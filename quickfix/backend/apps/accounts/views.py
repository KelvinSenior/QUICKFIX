import contextlib

from django.contrib.auth import authenticate
from django.utils.decorators import method_decorator
from django.views.decorators.csrf import ensure_csrf_cookie
from drf_spectacular.utils import OpenApiResponse, extend_schema
from rest_framework import status
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError
from rest_framework_simplejwt.serializers import TokenRefreshSerializer
from rest_framework_simplejwt.tokens import AccessToken, RefreshToken

from . import services
from .cookies import clear_refresh_cookie, enforce_csrf, read_refresh_cookie, set_refresh_cookie
from .models import User
from .serializers import (
    AuthResponseSerializer,
    CustomerRegistrationSerializer,
    LoginSerializer,
    PasswordChangeSerializer,
    PasswordResetConfirmSerializer,
    PasswordResetRequestSerializer,
    ProfessionalRegistrationSerializer,
    ProfileUpdateSerializer,
    UserSerializer,
)


def _session_response(user: User, status_code: int = status.HTTP_200_OK) -> Response:
    """Issue a token pair: access token in the body, refresh token in the HttpOnly cookie."""
    access, refresh = services.issue_tokens(user)
    response = Response({"access": access, "user": UserSerializer(user).data}, status=status_code)
    set_refresh_cookie(response, refresh)
    return response


class _PublicAuthView(APIView):
    """Endpoints that work without an access token and are protected by CSRF instead."""

    permission_classes = [AllowAny]
    authentication_classes: list = []

    def get_authenticate_header(self, request: Request) -> str:
        # Without this, DRF downgrades 401 responses to 403 on views that have no
        # authentication classes, and clients could not tell "signed out" from "forbidden".
        return 'Bearer realm="api"'

    def initial(self, request: Request, *args, **kwargs) -> None:
        super().initial(request, *args, **kwargs)
        if request.method not in ("GET", "HEAD", "OPTIONS"):
            enforce_csrf(request._request)


@method_decorator(ensure_csrf_cookie, name="dispatch")
class CsrfCookieView(_PublicAuthView):
    """Sets the CSRF cookie. The Angular app calls this once at start-up."""

    @extend_schema(responses={204: None})
    def get(self, request: Request) -> Response:
        return Response(status=status.HTTP_204_NO_CONTENT)


class RegisterCustomerView(_PublicAuthView):
    throttle_scope = "auth_register"

    @extend_schema(request=CustomerRegistrationSerializer, responses={201: AuthResponseSerializer})
    def post(self, request: Request) -> Response:
        serializer = CustomerRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = services.register_customer(**serializer.validated_data)
        return _session_response(user, status.HTTP_201_CREATED)


class RegisterProfessionalView(_PublicAuthView):
    throttle_scope = "auth_register"

    @extend_schema(
        request=ProfessionalRegistrationSerializer, responses={201: AuthResponseSerializer}
    )
    def post(self, request: Request) -> Response:
        serializer = ProfessionalRegistrationSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = services.register_professional(**serializer.validated_data)
        return _session_response(user, status.HTTP_201_CREATED)


class LoginView(_PublicAuthView):
    throttle_scope = "auth_login"

    @extend_schema(request=LoginSerializer, responses={200: AuthResponseSerializer})
    def post(self, request: Request) -> Response:
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request._request,
            email=serializer.validated_data["email"].strip().lower(),
            password=serializer.validated_data["password"],
        )
        if user is None:
            # Same message for unknown emails, wrong passwords and suspended accounts,
            # so the endpoint cannot be used to discover accounts.
            raise AuthenticationFailed("Incorrect email or password.", code="invalid_credentials")
        return _session_response(user)


class RefreshView(_PublicAuthView):
    """Exchanges the refresh cookie for a new access token, rotating the refresh token."""

    @extend_schema(request=None, responses={200: AuthResponseSerializer})
    def post(self, request: Request) -> Response:
        token = read_refresh_cookie(request)
        if not token:
            raise AuthenticationFailed("You are not signed in.", code="not_authenticated")

        serializer = TokenRefreshSerializer(data={"refresh": token})
        try:
            serializer.is_valid(raise_exception=True)
            user_id = AccessToken(serializer.validated_data["access"])["user_id"]
        except (TokenError, AuthenticationFailed):
            # Expired, malformed, already rotated/revoked, or the user is inactive.
            return self._expired()

        user = User.objects.filter(pk=user_id, is_active=True).first()
        if user is None:
            return self._expired()

        response = Response(
            {"access": serializer.validated_data["access"], "user": UserSerializer(user).data}
        )
        set_refresh_cookie(response, serializer.validated_data["refresh"])
        return response

    @staticmethod
    def _expired() -> Response:
        response = Response(
            {"code": "session_expired", "detail": "Your session has expired. Please sign in."},
            status=status.HTTP_401_UNAUTHORIZED,
        )
        clear_refresh_cookie(response)
        return response


class LogoutView(_PublicAuthView):
    @extend_schema(request=None, responses={204: None})
    def post(self, request: Request) -> Response:
        token = read_refresh_cookie(request)
        if token:
            # An expired or already-revoked token needs no further action.
            with contextlib.suppress(TokenError):
                RefreshToken(token).blacklist()
        response = Response(status=status.HTTP_204_NO_CONTENT)
        clear_refresh_cookie(response)
        return response


class MeView(APIView):
    permission_classes = [IsAuthenticated]

    @extend_schema(responses=UserSerializer)
    def get(self, request: Request) -> Response:
        return Response(UserSerializer(request.user).data)

    @extend_schema(request=ProfileUpdateSerializer, responses=UserSerializer)
    def patch(self, request: Request) -> Response:
        serializer = ProfileUpdateSerializer(request.user, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
        return Response(UserSerializer(user).data)


class PasswordChangeView(APIView):
    permission_classes = [IsAuthenticated]
    throttle_scope = "auth_login"

    @extend_schema(request=PasswordChangeSerializer, responses={200: AuthResponseSerializer})
    def post(self, request: Request) -> Response:
        serializer = PasswordChangeSerializer(data=request.data, context={"request": request})
        serializer.is_valid(raise_exception=True)
        services.change_password(
            user=request.user,
            current_password=serializer.validated_data["current_password"],
            new_password=serializer.validated_data["new_password"],
        )
        # Every other session was revoked; keep this one signed in with fresh tokens.
        return _session_response(request.user)


class PasswordResetRequestView(_PublicAuthView):
    throttle_scope = "auth_password_reset"

    @extend_schema(
        request=PasswordResetRequestSerializer,
        responses={202: OpenApiResponse(description="Accepted whether or not the email exists.")},
    )
    def post(self, request: Request) -> Response:
        serializer = PasswordResetRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.request_password_reset(email=serializer.validated_data["email"])
        return Response(
            {"detail": "If an account exists for that email, we've sent a reset link."},
            status=status.HTTP_202_ACCEPTED,
        )


class PasswordResetConfirmView(_PublicAuthView):
    throttle_scope = "auth_password_reset"

    @extend_schema(request=PasswordResetConfirmSerializer, responses={204: None})
    def post(self, request: Request) -> Response:
        serializer = PasswordResetConfirmSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        services.reset_password(**serializer.validated_data)
        return Response(status=status.HTTP_204_NO_CONTENT)
