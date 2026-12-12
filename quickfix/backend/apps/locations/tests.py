from unittest import mock

import httpx
import pytest

from apps.accounts.tests.factories import ProfessionalFactory
from apps.locations import geocoding
from apps.locations.geo import haversine_km, in_ghana, nearest_region
from apps.professionals.models import ServiceArea
from apps.professionals.tasks import geocode_service_area


def test_haversine_accra_to_kumasi():
    assert 195 < haversine_km(5.6037, -0.1870, 6.6885, -1.6244) < 205


@pytest.mark.parametrize(
    ("point", "region"),
    [
        ((5.65, -0.17), "greater_accra"),
        ((6.70, -1.62), "ashanti"),
        ((9.40, -0.84), "northern"),
        ((4.90, -1.76), "western"),
    ],
)
def test_nearest_region(point, region):
    assert nearest_region(*point) == region


def test_in_ghana():
    assert in_ghana(5.6, -0.2)
    assert not in_ghana(6.5, 3.4)  # Lagos


@pytest.mark.django_db
def test_region_endpoints(api_client):
    regions = api_client.get("/api/v1/locations/regions/").json()
    assert len(regions) == 16
    response = api_client.get("/api/v1/locations/nearest-region/", {"lat": 6.70, "lng": -1.62})
    assert response.json()["value"] == "ashanti"
    outside = api_client.get("/api/v1/locations/nearest-region/", {"lat": 51.5, "lng": -0.12})
    assert outside.status_code == 400


@pytest.mark.django_db
def test_public_config_exposes_only_the_browser_key(api_client, settings):
    settings.GOOGLE_MAPS_BROWSER_KEY = "browser-key"
    settings.GOOGLE_MAPS_SERVER_KEY = "server-secret"
    body = api_client.get("/api/v1/config/").json()
    assert body["maps"] == {"provider": "google", "browser_key": "browser-key", "geocoding": True}
    assert "server-secret" not in str(body)


# ------------------------------------------------------------------------ geocoding
def _google(status="OK", lat=5.6352, lng=-0.1612):
    body = {"status": status, "results": []}
    if status == "OK":
        body["results"] = [
            {
                "geometry": {"location": {"lat": lat, "lng": lng}},
                "formatted_address": "East Legon, Accra, Ghana",
            }
        ]
    return httpx.Response(200, json=body, request=httpx.Request("GET", geocoding.GEOCODE_URL))


def test_geocode_is_disabled_without_a_server_key(settings):
    settings.GOOGLE_MAPS_SERVER_KEY = ""
    with mock.patch("httpx.get") as get:
        assert geocoding.geocode("East Legon") is None
    get.assert_not_called()


def test_geocode_restricts_to_ghana(settings):
    settings.GOOGLE_MAPS_SERVER_KEY = "key"
    with mock.patch("httpx.get", return_value=_google()) as get:
        result = geocoding.geocode("East Legon, Greater Accra")
    assert (result.latitude, result.longitude) == (5.6352, -0.1612)
    assert get.call_args.kwargs["params"]["components"] == "country:GH"

    with mock.patch("httpx.get", return_value=_google(lat=6.5, lng=3.4)):
        assert geocoding.geocode("Somewhere in Lagos") is None
    with mock.patch("httpx.get", return_value=_google(status="ZERO_RESULTS")):
        assert geocoding.geocode("Nowhere") is None


@pytest.mark.django_db
def test_new_service_areas_are_geocoded(settings, auth_client, django_capture_on_commit_callbacks):
    settings.GOOGLE_MAPS_SERVER_KEY = "key"
    pro = ProfessionalFactory()
    with (
        mock.patch("httpx.get", return_value=_google()),
        django_capture_on_commit_callbacks(execute=True),
    ):
        response = auth_client(pro).post(
            "/api/v1/pro/service-areas/", {"locality": "East Legon", "region": "greater_accra"}
        )
    assert response.status_code == 201
    area = ServiceArea.objects.get()
    assert (float(area.latitude), float(area.longitude)) == (5.6352, -0.1612)


@pytest.mark.django_db
def test_geocoding_never_overwrites_coordinates_set_by_the_professional(settings):
    settings.GOOGLE_MAPS_SERVER_KEY = "key"
    area = ServiceArea.objects.create(
        professional=ProfessionalFactory().professional_profile,
        locality="Osu",
        region="greater_accra",
        latitude="5.556000",
        longitude="-0.182000",
    )
    with mock.patch("httpx.get") as get:
        geocode_service_area(str(area.pk))
    get.assert_not_called()


@pytest.mark.django_db
def test_renaming_an_area_clears_stale_coordinates(auth_client):
    pro = ProfessionalFactory()
    area = ServiceArea.objects.create(
        professional=pro.professional_profile,
        locality="Osu",
        region="greater_accra",
        latitude="5.556000",
        longitude="-0.182000",
    )
    response = auth_client(pro).patch(
        f"/api/v1/pro/service-areas/{area.id}/", {"locality": "Labone"}
    )
    assert response.status_code == 200
    area.refresh_from_db()
    assert area.latitude is None


@pytest.mark.django_db
def test_professionals_can_only_send_coordinates_in_ghana(auth_client):
    client = auth_client(ProfessionalFactory())
    lagos = {"locality": "Ikeja", "region": "greater_accra", "latitude": "6.6", "longitude": "3.35"}
    assert client.post("/api/v1/pro/service-areas/", lagos).status_code == 400
    half = {"locality": "Osu", "region": "greater_accra", "latitude": "5.55"}
    assert client.post("/api/v1/pro/service-areas/", half).status_code == 400
