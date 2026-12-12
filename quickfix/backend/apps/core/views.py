import logging

from django.core.cache import cache
from django.db import connection
from drf_spectacular.utils import extend_schema, inline_serializer
from rest_framework import serializers
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

logger = logging.getLogger(__name__)


class HealthView(APIView):
    """Liveness and dependency check used by Docker and load balancers."""

    permission_classes = [AllowAny]
    authentication_classes: list = []
    throttle_classes: list = []

    @extend_schema(
        responses=inline_serializer(
            "Health",
            {
                "status": serializers.CharField(),
                "database": serializers.CharField(),
                "cache": serializers.CharField(),
            },
        )
    )
    def get(self, request: Request) -> Response:
        checks = {"database": "ok", "cache": "ok"}
        try:
            with connection.cursor() as cursor:
                cursor.execute("SELECT 1")
        except Exception:
            logger.exception("Health check: database unavailable")
            checks["database"] = "unavailable"
        try:
            cache.set("health:ping", "1", timeout=5)
            if cache.get("health:ping") != "1":
                checks["cache"] = "unavailable"
        except Exception:
            logger.exception("Health check: cache unavailable")
            checks["cache"] = "unavailable"

        healthy = all(v == "ok" for v in checks.values())
        return Response(
            {"status": "ok" if healthy else "degraded", **checks}, status=200 if healthy else 503
        )


class PublicConfigView(APIView):
    """
    Runtime settings the web app needs, so keys can change without rebuilding it.
    Only values that are safe to publish appear here.
    """

    permission_classes = [AllowAny]
    authentication_classes: list = []

    @extend_schema(
        responses=inline_serializer(
            "PublicConfig",
            {
                "country": serializers.CharField(),
                "currency": serializers.CharField(),
                "maps": inline_serializer(
                    "MapsConfig",
                    {
                        "provider": serializers.CharField(),
                        "browser_key": serializers.CharField(allow_null=True),
                        "geocoding": serializers.BooleanField(),
                    },
                ),
            },
        )
    )
    def get(self, request: Request) -> Response:
        from django.conf import settings

        return Response(
            {
                "country": "GH",
                "currency": "GHS",
                "maps": {
                    "provider": "google",
                    # Referrer-restricted browser key: public by design. The server key never
                    # leaves the backend.
                    "browser_key": settings.GOOGLE_MAPS_BROWSER_KEY or None,
                    "geocoding": bool(settings.GOOGLE_MAPS_SERVER_KEY),
                },
            }
        )
