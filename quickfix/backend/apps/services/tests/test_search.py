"""Search and discovery over public offerings."""

from datetime import timedelta
from decimal import Decimal

import pytest
from django.utils import timezone

from apps.services.tests.factories import (
    CategoryFactory,
    OfferingFactory,
    ServiceAreaFactory,
    ServiceFactory,
    approved_professional,
)

pytestmark = pytest.mark.django_db

SEARCH = "/api/v1/search/"


@pytest.fixture
def market():
    """A small marketplace: two trades, three professionals in two cities."""
    electrical = CategoryFactory(name="Electrical", slug="electrical", sort_order=0)
    plumbing = CategoryFactory(name="Plumbing", slug="plumbing", sort_order=1)
    sockets = ServiceFactory(category=electrical, name="Socket installation", slug="sockets")
    wiring = ServiceFactory(category=electrical, name="House wiring", slug="wiring")
    leaks = ServiceFactory(category=plumbing, name="Leak repair", slug="leaks")

    kofi = approved_professional(
        display_name="Djan Electricals",
        rating_average=Decimal("4.90"),
        rating_count=120,
        skills=["Fault finding"],
        base_locality="East Legon",
        base_region="greater_accra",
    )
    ServiceAreaFactory(
        professional=kofi,
        locality="East Legon",
        region="greater_accra",
        latitude="5.635200",
        longitude="-0.161200",
        radius_km=10,
    )
    yaw = approved_professional(
        display_name="Boateng Plumbing",
        rating_average=Decimal("4.60"),
        rating_count=40,
        base_locality="Bantama",
        base_region="ashanti",
        is_accepting_bookings=False,
    )
    ServiceAreaFactory(
        professional=yaw,
        locality="Bantama",
        region="ashanti",
        latitude="6.702000",
        longitude="-1.633000",
        radius_km=10,
    )
    ama = approved_professional(
        display_name="Ama Wiring Co",
        rating_average=Decimal("4.20"),
        rating_count=5,
        base_region="greater_accra",
    )
    ServiceAreaFactory(professional=ama, locality="Madina", region="greater_accra")  # no coords

    return {
        "kofi_sockets": OfferingFactory(professional=kofi, service=sockets, price="150.00"),
        "kofi_wiring": OfferingFactory(
            professional=kofi, service=wiring, pricing_model="quote", price=None
        ),
        "yaw_leaks": OfferingFactory(
            professional=yaw, service=leaks, pricing_model="hourly", price="100.00"
        ),
        "ama_wiring": OfferingFactory(professional=ama, service=wiring, price="400.00"),
    }


def ids(response) -> list[str]:
    assert response.status_code == 200, response.json()
    return [r["id"] for r in response.json()["results"]]


def test_without_filters_lists_everything_best_rated_first(api_client, market):
    result = ids(api_client.get(SEARCH))
    kofi = {str(market["kofi_sockets"].id), str(market["kofi_wiring"].id)}
    assert set(result[:2]) == kofi  # rated 4.90
    assert result[2] == str(market["yaw_leaks"].id)  # 4.60
    assert result[3] == str(market["ama_wiring"].id)  # 4.20


@pytest.mark.parametrize(
    ("query", "expected"),
    [
        ("socket", {"kofi_sockets"}),
        ("plumbing", {"yaw_leaks"}),
        ("plumbr", {"yaw_leaks"}),  # typo
        ("electrician", {"kofi_sockets", "kofi_wiring", "ama_wiring"}),  # stem/trigram
        ("djan", {"kofi_sockets", "kofi_wiring"}),  # professional name
        ("fault finding", {"kofi_sockets", "kofi_wiring"}),  # skills
        ("bantama", {"yaw_leaks"}),  # locality
    ],
)
def test_text_search(api_client, market, query, expected):
    result = set(ids(api_client.get(SEARCH, {"q": query})))
    assert result == {str(market[name].id) for name in expected}


def test_all_words_must_match(api_client, market):
    assert ids(api_client.get(SEARCH, {"q": "socket leak"})) == []


def test_filters_combine(api_client, market):
    assert set(ids(api_client.get(SEARCH, {"category": "electrical", "max_price": "200"}))) == {
        str(market["kofi_sockets"].id)
    }
    assert ids(api_client.get(SEARCH, {"region": "ashanti"})) == [str(market["yaw_leaks"].id)]
    assert ids(api_client.get(SEARCH, {"pricing_model": "quote"})) == [
        str(market["kofi_wiring"].id)
    ]
    assert str(market["yaw_leaks"].id) not in ids(api_client.get(SEARCH, {"accepting": "true"}))
    assert set(ids(api_client.get(SEARCH, {"min_rating": "4.5", "category": "electrical"}))) == {
        str(market["kofi_sockets"].id),
        str(market["kofi_wiring"].id),
    }
    assert ids(api_client.get(SEARCH, {"locality": "madina"})) == [str(market["ama_wiring"].id)]


def test_price_sorting_puts_quotes_last(api_client, market):
    result = ids(api_client.get(SEARCH, {"category": "electrical", "sort": "price_low"}))
    assert result == [str(market[n].id) for n in ("kofi_sockets", "ama_wiring", "kofi_wiring")]


def test_location_search_only_returns_professionals_who_cover_the_point(api_client, market):
    near_east_legon = {"lat": "5.6500", "lng": "-0.1700"}  # ~2 km away
    response = api_client.get(SEARCH, near_east_legon)
    assert set(ids(response)) == {str(market["kofi_sockets"].id), str(market["kofi_wiring"].id)}
    assert 0 < response.json()["results"][0]["distance_km"] < 3

    far_away = {"lat": "6.1", "lng": "-0.26"}  # Koforidua
    assert ids(api_client.get(SEARCH, far_away)) == []


def test_unapproved_professionals_never_appear(api_client, market):
    profile = market["kofi_sockets"].professional
    profile.verification_status = "suspended"
    profile.save()
    result = ids(api_client.get(SEARCH, {"q": "socket"}))
    assert result == []


@pytest.mark.parametrize(
    "params",
    [
        {"region": "lagos"},
        {"lat": "5.6"},
        {"min_price": "500", "max_price": "10"},
        {"sort": "random"},
        {"min_rating": "9"},
    ],
)
def test_invalid_parameters_are_rejected(api_client, params):
    response = api_client.get(SEARCH, params)
    assert response.status_code == 400
    assert response.json()["code"] == "validation_error"


def test_results_are_paginated(api_client, market):
    body = api_client.get(SEARCH, {"page_size": 2}).json()
    assert body["count"] == 4
    assert len(body["results"]) == 2
    assert body["next"]


# ------------------------------------------------------------------------- homepage
def test_home_sections(api_client, market):
    kofi = market["kofi_sockets"].professional
    kofi.featured_until = timezone.now() + timedelta(days=5)
    kofi.save()
    expired = market["ama_wiring"].professional
    expired.featured_until = timezone.now() - timedelta(days=1)
    expired.save()

    body = api_client.get("/api/v1/home/").json()

    assert [p["display_name"] for p in body["featured"]] == ["Djan Electricals"]
    assert body["featured"][0]["from_price"] == "150.00"
    assert body["featured"][0]["primary_category"] == "Electrical"
    assert [p["display_name"] for p in body["top_rated"]][0] == "Djan Electricals"
    assert {c["slug"]: c["offering_count"] for c in body["categories"]} == {
        "electrical": 3,
        "plumbing": 1,
    }
    # One service per category in the popular row.
    categories = [s["category"]["slug"] for s in body["popular_services"]]
    assert sorted(categories) == ["electrical", "plumbing"]


def test_home_can_focus_on_a_region(api_client, market):
    body = api_client.get("/api/v1/home/", {"region": "ashanti"}).json()
    assert body["region"] == "ashanti"
    assert [p["display_name"] for p in body["newest"]] == ["Boateng Plumbing"]


def test_professionals_without_bookable_listings_are_not_on_the_homepage(api_client, market):
    lonely = approved_professional(display_name="No Listings Yet")
    OfferingFactory(professional=lonely, is_active=False)
    names = [p["display_name"] for p in api_client.get("/api/v1/home/").json()["newest"]]
    assert "No Listings Yet" not in names
