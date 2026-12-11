"""Refresh-token cookie handling and the CSRF check for cookie-authenticated endpoints."""

from django.conf import settings
from django.http import HttpRequest
from rest_framework.authentication import CSRFCheck
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response
from rest_framework_simplejwt.settings import api_settings as jwt_settings


def _config() -> dict:
    return settings.AUTH_REFRESH_COOKIE


def read_refresh_cookie(request: HttpRequest) -> str | None:
    return request.COOKIES.get(_config()["NAME"]) or None


def set_refresh_cookie(response: Response, refresh_token: str) -> None:
    cfg = _config()
    response.set_cookie(
        cfg["NAME"],
        refresh_token,
        max_age=int(jwt_settings.REFRESH_TOKEN_LIFETIME.total_seconds()),
        path=cfg["PATH"],
        secure=cfg["SECURE"],
        httponly=True,
        samesite=cfg["SAMESITE"],
    )


def clear_refresh_cookie(response: Response) -> None:
    cfg = _config()
    response.delete_cookie(cfg["NAME"], path=cfg["PATH"], samesite=cfg["SAMESITE"])


def enforce_csrf(request: HttpRequest) -> None:
    """
    DRF views are CSRF-exempt unless they use session authentication. Endpoints that
    act on the refresh cookie must still be protected, so run Django's check here.
    """

    def _noop(_request):  # CsrfViewMiddleware needs a get_response callable
        return None

    check = CSRFCheck(_noop)
    check.process_request(request)
    reason = check.process_view(request, None, (), {})
    if reason:
        raise PermissionDenied(f"CSRF check failed: {reason}")
