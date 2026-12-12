from drf_spectacular.utils import OpenApiParameter, extend_schema
from rest_framework import serializers
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from .geo import in_ghana, nearest_region
from .regions import REGION_CENTRES, Region


class RegionSerializer(serializers.Serializer):
    """Documentation shape for a region and its centre."""

    value = serializers.CharField()
    label = serializers.CharField()
    latitude = serializers.FloatField()
    longitude = serializers.FloatField()


def _region(value: str) -> dict:
    lat, lng = REGION_CENTRES[value]
    return {"value": value, "label": Region(value).label, "latitude": lat, "longitude": lng}


class RegionListView(APIView):
    permission_classes = [AllowAny]

    @extend_schema(responses=RegionSerializer(many=True))
    def get(self, request: Request) -> Response:
        return Response([_region(value) for value in Region.values])


class _PointSerializer(serializers.Serializer):
    lat = serializers.FloatField(min_value=-90, max_value=90)
    lng = serializers.FloatField(min_value=-180, max_value=180)


class NearestRegionView(APIView):
    """Which region a device location falls in (approximate, via regional capitals)."""

    permission_classes = [AllowAny]

    @extend_schema(
        parameters=[OpenApiParameter("lat", float), OpenApiParameter("lng", float)],
        responses=RegionSerializer,
    )
    def get(self, request: Request) -> Response:
        point = _PointSerializer(data=request.query_params)
        point.is_valid(raise_exception=True)
        lat, lng = point.validated_data["lat"], point.validated_data["lng"]
        if not in_ghana(lat, lng):
            raise ValidationError({"lat": ["Quickfix currently serves locations in Ghana only."]})
        return Response(_region(nearest_region(lat, lng)))
