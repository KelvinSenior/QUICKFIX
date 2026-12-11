import pytest

from apps.accounts.tests.factories import ProfessionalFactory
from apps.core.tests.files import image_upload
from apps.services.tests.factories import OfferingFactory, ServiceAreaFactory

pytestmark = pytest.mark.django_db

PROFILE = "/api/v1/pro/profile/"
AREAS = "/api/v1/pro/service-areas/"


def test_new_profile_reports_what_is_missing(auth_client, professional):
    body = auth_client(professional).get(PROFILE).json()
    assert body["verification_status"] == "draft"
    assert body["completion"] == {
        "profile": False,
        "services": False,
        "service_areas": False,
        "submitted": False,
        "can_submit": False,
    }


def test_completion_tracks_profile_services_and_areas(auth_client, professional):
    client = auth_client(professional)
    client.put(f"{PROFILE}photo/", {"photo": image_upload()}, format="multipart")
    client.patch(
        PROFILE,
        {
            "headline": "Electrician in Accra",
            "bio": "Nine years of wiring, fault finding and lighting work across Accra.",
            "base_locality": "Osu",
            "base_region": "greater_accra",
        },
    )
    profile = professional.professional_profile
    OfferingFactory(professional=profile)
    ServiceAreaFactory(professional=profile)

    completion = client.get(PROFILE).json()["completion"]
    assert completion["profile"] and completion["services"] and completion["service_areas"]
    assert completion["can_submit"] is True


def test_skills_are_cleaned_and_deduplicated(auth_client, professional):
    response = auth_client(professional).patch(
        PROFILE, {"skills": ["  House   wiring ", "house wiring", "Lighting"]}
    )
    assert response.status_code == 200
    assert response.json()["skills"] == ["House wiring", "Lighting"]


def test_professionals_cannot_verify_themselves(auth_client, professional):
    response = auth_client(professional).patch(
        PROFILE, {"verification_status": "approved", "rating_average": "5.00"}
    )
    assert response.status_code == 200
    profile = professional.professional_profile
    profile.refresh_from_db()
    assert profile.verification_status == "draft"
    assert profile.rating_average == 0


def test_invalid_region_is_rejected(auth_client, professional):
    response = auth_client(professional).patch(PROFILE, {"base_region": "lagos"})
    assert response.status_code == 400


def test_profile_photo_upload_and_removal(auth_client, professional):
    client = auth_client(professional)
    response = client.put(f"{PROFILE}photo/", {"photo": image_upload()}, format="multipart")
    assert response.status_code == 200
    assert response.json()["photo"].startswith("/media/professionals/photos/")

    assert client.delete(f"{PROFILE}photo/").json()["photo"] is None


def test_service_areas_are_unique_and_isolated(auth_client, professional):
    client = auth_client(professional)
    assert (
        client.post(AREAS, {"locality": "East Legon", "region": "greater_accra"}).status_code == 201
    )
    duplicate = client.post(AREAS, {"locality": "east  legon", "region": "greater_accra"})
    assert duplicate.status_code == 400

    other_area = ServiceAreaFactory(professional=ProfessionalFactory().professional_profile)
    assert [a["locality"] for a in client.get(AREAS).json()] == ["East Legon"]
    assert client.delete(f"{AREAS}{other_area.id}/").status_code == 404


def test_service_area_limit(auth_client, professional):
    client = auth_client(professional)
    for i in range(10):
        assert client.post(AREAS, {"locality": f"Area {i}", "region": "volta"}).status_code == 201
    response = client.post(AREAS, {"locality": "One too many", "region": "volta"})
    assert response.status_code == 400
    assert response.json()["code"] == "limit_reached"


def test_customers_cannot_use_professional_endpoints(auth_client, customer):
    client = auth_client(customer)
    assert client.get(PROFILE).status_code == 403
    assert client.get(AREAS).status_code == 403
