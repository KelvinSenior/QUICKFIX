"""Public catalogue: only active, approved content is ever visible."""

import pytest

from apps.accounts.tests.factories import ProfessionalFactory
from apps.professionals.models import VerificationStatus
from apps.services.tests.factories import (
    CategoryFactory,
    OfferingFactory,
    ServiceAreaFactory,
    ServiceFactory,
    approved_professional,
)

pytestmark = pytest.mark.django_db


def test_categories_list_active_only_with_service_counts(api_client):
    electrical = CategoryFactory(name="Electrical", slug="electrical", sort_order=0)
    ServiceFactory(category=electrical)
    ServiceFactory(category=electrical, is_active=False)
    CategoryFactory(name="Retired", slug="retired", is_active=False)

    response = api_client.get("/api/v1/categories/")

    assert response.status_code == 200
    assert [(c["slug"], c["service_count"]) for c in response.json()] == [("electrical", 1)]


def test_categories_follow_the_admin_defined_order(api_client):
    CategoryFactory(name="Zebra first", slug="z", sort_order=0)
    CategoryFactory(name="Alpha second", slug="a", sort_order=1)
    CategoryFactory(name="Beta second", slug="b", sort_order=1)

    slugs = [c["slug"] for c in api_client.get("/api/v1/categories/").json()]

    assert slugs == ["z", "a", "b"]


def test_category_detail_lists_active_services(api_client):
    category = CategoryFactory(slug="plumbing")
    ServiceFactory(category=category, name="Leak repair")
    ServiceFactory(category=category, name="Old service", is_active=False)

    body = api_client.get("/api/v1/categories/plumbing/").json()

    assert [s["name"] for s in body["services"]] == ["Leak repair"]


def test_services_can_be_filtered_by_category(api_client):
    a, b = CategoryFactory(slug="a"), CategoryFactory(slug="b")
    ServiceFactory(category=a, name="Only in A")
    ServiceFactory(category=b)

    body = api_client.get("/api/v1/services/?category=a").json()

    assert [s["name"] for s in body] == ["Only in A"]


def test_offering_from_approved_professional_is_public(api_client):
    profile = approved_professional(headline="Electrician")
    offering = OfferingFactory(professional=profile)
    ServiceAreaFactory(professional=profile, locality="Osu", latitude="5.556", longitude="-0.18")

    response = api_client.get(f"/api/v1/offerings/{offering.id}/")

    assert response.status_code == 200
    body = response.json()
    assert body["price"] == "150.00"
    assert body["currency"] == "GHS"
    assert body["professional"]["is_verified"] is True
    assert body["service_areas"] == [
        {
            "locality": "Osu",
            "region": "greater_accra",
            "region_label": "Greater Accra",
            "radius_km": 10,
        }
    ]  # no coordinates


@pytest.mark.parametrize(
    "hide",
    [
        "draft",
        "submitted",
        "rejected",
        "suspended",
        "inactive_offering",
        "inactive_service",
        "inactive_category",
        "inactive_user",
    ],
)
def test_offerings_are_hidden_unless_everything_is_live(api_client, hide):
    profile = approved_professional()
    offering = OfferingFactory(professional=profile)
    if hide in ("draft", "submitted", "rejected", "suspended"):
        profile.verification_status = hide
        profile.save()
    elif hide == "inactive_offering":
        offering.is_active = False
        offering.save()
    elif hide == "inactive_service":
        offering.service.is_active = False
        offering.service.save()
    elif hide == "inactive_category":
        offering.service.category.is_active = False
        offering.service.category.save()
    else:
        profile.user.is_active = False
        profile.user.save()

    assert api_client.get(f"/api/v1/offerings/{offering.id}/").status_code == 404


def test_public_professional_profile(api_client):
    profile = approved_professional(bio="Experienced", skills=["Wiring"])
    OfferingFactory(professional=profile)
    OfferingFactory(professional=profile, is_active=False)

    response = api_client.get(f"/api/v1/professionals/{profile.slug}/")

    assert response.status_code == 200
    body = response.json()
    assert body["skills"] == ["Wiring"]
    assert len(body["offerings"]) == 1
    serialized = str(body)
    assert profile.user.email not in serialized
    assert str(profile.user.phone_number) not in serialized


def test_unapproved_professional_profile_is_not_found(api_client):
    profile = ProfessionalFactory().professional_profile
    assert profile.verification_status == VerificationStatus.DRAFT
    assert api_client.get(f"/api/v1/professionals/{profile.slug}/").status_code == 404
