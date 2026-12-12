from django.shortcuts import get_object_or_404
from drf_spectacular.utils import OpenApiParameter, extend_schema, inline_serializer
from rest_framework import generics, mixins, serializers, status, viewsets
from rest_framework.parsers import MultiPartParser
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.core.pagination import StandardPagination
from apps.core.permissions import IsProfessional
from apps.locations.regions import Region
from apps.professionals.selectors import (
    featured_professionals,
    newest_professionals,
    top_rated_professionals,
)
from apps.professionals.serializers import ProfessionalListingSerializer

from . import services
from .models import ProfessionalService
from .search import SearchParams, search_offerings
from .selectors import (
    active_categories,
    active_services,
    categories_with_listings,
    popular_services,
    public_offerings,
)
from .serializers import (
    CategoryDetailSerializer,
    CategoryListingSerializer,
    CategorySerializer,
    OfferingPhotoSerializer,
    OfferingPhotoUploadSerializer,
    PopularServiceSerializer,
    ProOfferingSerializer,
    PublicOfferingSerializer,
    SearchQuerySerializer,
    SearchResultSerializer,
    ServiceSerializer,
)


# --------------------------------------------------------------------------- public
class CategoryListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = CategorySerializer
    pagination_class = None
    queryset = active_categories()


class CategoryDetailView(generics.RetrieveAPIView):
    permission_classes = [AllowAny]
    serializer_class = CategoryDetailSerializer
    lookup_field = "slug"
    queryset = active_categories()


@extend_schema(parameters=[OpenApiParameter("category", str, description="Category slug")])
class ServiceListView(generics.ListAPIView):
    permission_classes = [AllowAny]
    serializer_class = ServiceSerializer
    pagination_class = None

    def get_queryset(self):
        qs = active_services()
        category = self.request.query_params.get("category")
        return qs.filter(category__slug=category) if category else qs


class OfferingDetailView(generics.RetrieveAPIView):
    """A bookable offering with its professional: the service details page."""

    permission_classes = [AllowAny]
    serializer_class = PublicOfferingSerializer

    def get_queryset(self):
        return public_offerings().prefetch_related("professional__service_areas")


# ------------------------------------------------------------- professional (own)
def _own_offerings(request: Request):
    return (
        ProfessionalService.objects.filter(professional__user=request.user)
        .select_related("service__category")
        .prefetch_related("photos")
    )


class ProOfferingViewSet(
    mixins.ListModelMixin,
    mixins.CreateModelMixin,
    mixins.RetrieveModelMixin,
    mixins.UpdateModelMixin,
    mixins.DestroyModelMixin,
    viewsets.GenericViewSet,
):
    """A professional's own service listings. Other professionals' listings are 404."""

    permission_classes = [IsProfessional]
    serializer_class = ProOfferingSerializer
    pagination_class = None
    http_method_names = ["get", "post", "patch", "delete"]

    def get_queryset(self):
        return _own_offerings(self.request)

    def perform_create(self, serializer: ProOfferingSerializer) -> None:
        data = dict(serializer.validated_data)
        service = data.pop("service")
        serializer.instance = services.create_offering(
            profile=self.request.user.professional_profile, service=service, **data
        )

    def destroy(self, request: Request, *args, **kwargs) -> Response:
        deleted = services.delete_offering(offering=self.get_object())
        if deleted:
            return Response(status=status.HTTP_204_NO_CONTENT)
        return Response(
            {"detail": "This listing has bookings, so it was deactivated instead of deleted."},
            status=status.HTTP_200_OK,
        )


class ProOfferingPhotoListView(APIView):
    permission_classes = [IsProfessional]
    parser_classes = [MultiPartParser]

    @extend_schema(request=OfferingPhotoUploadSerializer, responses={201: OfferingPhotoSerializer})
    def post(self, request: Request, offering_id) -> Response:
        offering = get_object_or_404(_own_offerings(request), pk=offering_id)
        serializer = OfferingPhotoUploadSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        photo = services.add_offering_photo(offering=offering, **serializer.validated_data)
        return Response(OfferingPhotoSerializer(photo).data, status=status.HTTP_201_CREATED)


class ProOfferingPhotoDetailView(APIView):
    permission_classes = [IsProfessional]

    @extend_schema(responses={204: None})
    def delete(self, request: Request, offering_id, pk) -> Response:
        offering = get_object_or_404(_own_offerings(request), pk=offering_id)
        photo = get_object_or_404(offering.photos.all(), pk=pk)
        services.delete_offering_photo(photo=photo)
        return Response(status=status.HTTP_204_NO_CONTENT)


# ------------------------------------------------------------------------ discovery
class SearchPagination(StandardPagination):
    page_size = 12
    max_page_size = 48


@extend_schema(parameters=[SearchQuerySerializer])
class SearchView(generics.ListAPIView):
    """
    Search bookable offerings by text, category, location, price, rating and
    availability. With lat/lng, only professionals whose service areas cover the point
    are returned, nearest first.
    """

    permission_classes = [AllowAny]
    serializer_class = SearchResultSerializer
    pagination_class = SearchPagination

    def get_queryset(self):
        params = SearchQuerySerializer(data=self.request.query_params)
        params.is_valid(raise_exception=True)
        data = params.validated_data
        return search_offerings(
            SearchParams(
                q=data["q"],
                category=data["category"],
                service=data["service"],
                region=data["region"],
                locality=data["locality"],
                min_price=data["min_price"],
                max_price=data["max_price"],
                pricing_model=data["pricing_model"],
                min_rating=data["min_rating"],
                accepting_only=data["accepting"],
                lat=data["lat"],
                lng=data["lng"],
                sort=data["sort"],
            )
        )


class HomeView(APIView):
    """Everything the homepage shows, in one request. `region` narrows the professionals."""

    permission_classes = [AllowAny]

    @extend_schema(
        parameters=[OpenApiParameter("region", str)],
        responses=inline_serializer(
            "Home",
            {
                "region": serializers.CharField(allow_null=True),
                "categories": CategoryListingSerializer(many=True),
                "popular_services": PopularServiceSerializer(many=True),
                "featured": ProfessionalListingSerializer(many=True),
                "top_rated": ProfessionalListingSerializer(many=True),
                "newest": ProfessionalListingSerializer(many=True),
            },
        ),
    )
    def get(self, request: Request) -> Response:
        region = request.query_params.get("region", "")
        if region not in Region.values:
            region = ""

        def cards(queryset):
            return ProfessionalListingSerializer(queryset, many=True).data

        return Response(
            {
                "region": region or None,
                "categories": CategoryListingSerializer(categories_with_listings(), many=True).data,
                "popular_services": PopularServiceSerializer(popular_services(), many=True).data,
                "featured": cards(featured_professionals(region)),
                "top_rated": cards(top_rated_professionals(region)),
                "newest": cards(newest_professionals(region)),
            }
        )
