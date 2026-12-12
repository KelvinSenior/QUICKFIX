from django.http import FileResponse
from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, OpenApiResponse, extend_schema
from rest_framework import generics, mixins, status, viewsets
from rest_framework.decorators import action
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.permissions import IsPlatformAdmin, IsProfessional

from . import services, verification
from .models import ServiceArea, SubmissionStatus, VerificationDocument
from .selectors import latest_verification, public_professionals, verification_queue
from .serializers import (
    AdminVerificationDetailSerializer,
    AdminVerificationListSerializer,
    ProfilePhotoSerializer,
    ProProfileSerializer,
    ProVerificationSerializer,
    PublicProfessionalSerializer,
    RejectVerificationSerializer,
    ServiceAreaSerializer,
    VerificationSubmitSerializer,
)


# --------------------------------------------------------------------------- public
class PublicProfessionalView(generics.RetrieveAPIView):
    """A professional's public profile. Unapproved or suspended profiles are 404."""

    permission_classes = [AllowAny]
    serializer_class = PublicProfessionalSerializer
    lookup_field = "slug"

    def get_queryset(self):
        return public_professionals()


# ------------------------------------------------------------- professional (own)
class ProProfileView(generics.RetrieveUpdateAPIView):
    permission_classes = [IsProfessional]
    serializer_class = ProProfileSerializer
    http_method_names = ["get", "patch"]

    def get_object(self):
        return self.request.user.professional_profile


class ProProfilePhotoView(APIView):
    permission_classes = [IsProfessional]
    parser_classes = [MultiPartParser]

    @extend_schema(request=ProfilePhotoSerializer, responses=ProProfileSerializer)
    def put(self, request: Request) -> Response:
        serializer = ProfilePhotoSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        profile = services.set_profile_photo(
            profile=request.user.professional_profile, image=serializer.validated_data["photo"]
        )
        return Response(ProProfileSerializer(profile).data)

    @extend_schema(request=None, responses=ProProfileSerializer)
    def delete(self, request: Request) -> Response:
        profile = services.remove_profile_photo(profile=request.user.professional_profile)
        return Response(ProProfileSerializer(profile).data)


class ProServiceAreaViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    permission_classes = [IsProfessional]
    serializer_class = ServiceAreaSerializer
    pagination_class = None
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return ServiceArea.objects.filter(professional__user=self.request.user)

    def perform_create(self, serializer: ServiceAreaSerializer) -> None:
        serializer.instance = services.add_service_area(
            profile=self.request.user.professional_profile, **serializer.validated_data
        )

    def perform_update(self, serializer: ServiceAreaSerializer) -> None:
        serializer.instance = services.update_service_area(
            area=serializer.instance, **serializer.validated_data
        )


class ProVerificationView(APIView):
    """The professional's latest verification submission, and resubmission."""

    permission_classes = [IsProfessional]
    parser_classes = [MultiPartParser]

    @extend_schema(responses={200: ProVerificationSerializer})
    def get(self, request: Request) -> Response:
        submission = latest_verification(request.user.professional_profile)
        return Response(ProVerificationSerializer(submission).data if submission else None)

    @extend_schema(request=VerificationSubmitSerializer, responses={201: ProVerificationSerializer})
    def post(self, request: Request) -> Response:
        serializer = VerificationSubmitSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        submission = verification.submit_verification(
            profile=request.user.professional_profile,
            documents=serializer.documents,
            **serializer.details,
        )
        return Response(ProVerificationSerializer(submission).data, status=status.HTTP_201_CREATED)


# --------------------------------------------------------------------------- admin
@extend_schema(parameters=[OpenApiParameter("status", str, enum=SubmissionStatus.values)])
class AdminVerificationViewSet(viewsets.ReadOnlyModelViewSet):
    """Review queue for professional verification. Administrators only."""

    permission_classes = [IsPlatformAdmin]

    def get_queryset(self):
        status_filter = self.request.query_params.get("status")
        if status_filter not in SubmissionStatus.values:
            status_filter = None
        return verification_queue(status_filter)

    def get_serializer_class(self):
        if self.action == "list":
            return AdminVerificationListSerializer
        return AdminVerificationDetailSerializer

    @extend_schema(request=None, responses=AdminVerificationDetailSerializer)
    @action(detail=True, methods=["post"])
    def approve(self, request: Request, pk=None) -> Response:
        result = verification.approve_verification(
            verification=self.get_object(), admin=request.user, request=request._request
        )
        return Response(AdminVerificationDetailSerializer(result).data)

    @extend_schema(
        request=RejectVerificationSerializer, responses=AdminVerificationDetailSerializer
    )
    @action(detail=True, methods=["post"])
    def reject(self, request: Request, pk=None) -> Response:
        serializer = RejectVerificationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        result = verification.reject_verification(
            verification=self.get_object(),
            admin=request.user,
            reason=serializer.validated_data["reason"],
            request=request._request,
        )
        return Response(AdminVerificationDetailSerializer(result).data)


class AdminVerificationDocumentView(APIView):
    """Streams a private identity document to an administrator. Never cached."""

    permission_classes = [IsPlatformAdmin]

    @extend_schema(responses={200: OpenApiResponse(description="The document file")})
    def get(self, request: Request, verification_id, pk) -> FileResponse:
        document = get_object_or_404(
            VerificationDocument.objects.select_related("verification"),
            pk=pk,
            verification_id=verification_id,
        )
        response = FileResponse(document.file.open("rb"), content_type=document.content_type)
        response["Content-Disposition"] = "inline"
        response["Cache-Control"] = "private, no-store"
        return response
