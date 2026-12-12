"""
Distance maths. Kept in one module so it can move to PostGIS later without touching
callers (see docs/decisions/0004-maps-provider.md).
"""

from math import asin, cos, radians, sin, sqrt

from django.db.models import F, FloatField, Func, Value
from django.db.models.functions import ACos, Cast, Cos, Greatest, Least, Radians, Sin

from .regions import REGION_CENTRES

EARTH_RADIUS_KM = 6371.0088

# Generous bounding box around Ghana, used to reject coordinates that can't be local.
GHANA_BOUNDS = {"lat": (4.5, 11.3), "lng": (-3.4, 1.3)}


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    """Great-circle distance between two points, in kilometres."""
    phi1, phi2 = radians(lat1), radians(lat2)
    d_phi = radians(lat2 - lat1)
    d_lambda = radians(lng2 - lng1)
    a = sin(d_phi / 2) ** 2 + cos(phi1) * cos(phi2) * sin(d_lambda / 2) ** 2
    return 2 * EARTH_RADIUS_KM * asin(sqrt(a))


def valid_coordinates(lat: float | None, lng: float | None) -> bool:
    return lat is not None and lng is not None and -90 <= lat <= 90 and -180 <= lng <= 180


def in_ghana(lat: float, lng: float) -> bool:
    (lat_min, lat_max), (lng_min, lng_max) = GHANA_BOUNDS["lat"], GHANA_BOUNDS["lng"]
    return lat_min <= lat <= lat_max and lng_min <= lng <= lng_max


def nearest_region(lat: float, lng: float) -> str:
    """The region whose capital is closest. Approximate, but needs no map provider."""
    return min(REGION_CENTRES, key=lambda r: haversine_km(lat, lng, *REGION_CENTRES[r]))


def distance_km_expression(
    lat: float, lng: float, lat_field: str = "latitude", lng_field: str = "longitude"
) -> Func:
    """
    SQL expression for the distance in km from (lat, lng) to the row's coordinates
    (spherical law of cosines, clamped so rounding can't push ACOS out of its domain).
    Rows without coordinates evaluate to NULL.
    """
    row_lat = Radians(Cast(F(lat_field), FloatField()))
    row_lng = Radians(Cast(F(lng_field), FloatField()))
    point_lat = Radians(Value(float(lat)))
    point_lng = Radians(Value(float(lng)))
    cosine = Cos(point_lat) * Cos(row_lat) * Cos(row_lng - point_lng) + Sin(point_lat) * Sin(
        row_lat
    )
    clamped = Least(Greatest(cosine, Value(-1.0)), Value(1.0))
    return Value(EARTH_RADIUS_KM) * ACos(clamped)
