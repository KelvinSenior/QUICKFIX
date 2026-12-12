"""
Server-side geocoding through the Google Geocoding API (docs/decisions/0004).

Only used when GOOGLE_MAPS_SERVER_KEY is configured. Without it, geocode() returns None
and callers keep working without coordinates (region-level discovery).
"""

import logging
from dataclasses import dataclass

import httpx
from django.conf import settings

from .geo import in_ghana

logger = logging.getLogger(__name__)

GEOCODE_URL = "https://maps.googleapis.com/maps/api/geocode/json"
TIMEOUT_SECONDS = 8


@dataclass(frozen=True)
class GeocodeResult:
    latitude: float
    longitude: float
    formatted_address: str


def is_configured() -> bool:
    return bool(settings.GOOGLE_MAPS_SERVER_KEY)


def geocode(address: str) -> GeocodeResult | None:
    """Coordinates for an address in Ghana, or None if unknown or not configured."""
    if not is_configured() or not address.strip():
        return None
    params = {
        "address": address,
        "components": "country:GH",
        "region": "gh",
        "key": settings.GOOGLE_MAPS_SERVER_KEY,
    }
    try:
        response = httpx.get(GEOCODE_URL, params=params, timeout=TIMEOUT_SECONDS)
        response.raise_for_status()
        body = response.json()
    except (httpx.HTTPError, ValueError):
        logger.warning("Geocoding request failed", exc_info=True)
        raise  # transient: let the Celery task retry

    status = body.get("status")
    if status == "ZERO_RESULTS":
        return None
    if status != "OK":
        # REQUEST_DENIED / OVER_QUERY_LIMIT etc. are configuration problems; never log the key.
        logger.error("Geocoding returned %s: %s", status, body.get("error_message", ""))
        return None

    first = body["results"][0]
    location = first["geometry"]["location"]
    lat, lng = float(location["lat"]), float(location["lng"])
    if not in_ghana(lat, lng):
        return None
    return GeocodeResult(lat, lng, first.get("formatted_address", ""))
