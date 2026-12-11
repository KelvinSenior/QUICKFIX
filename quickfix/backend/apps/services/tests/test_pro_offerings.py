"""Professionals managing their own listings; isolation between professionals."""

import io

import pytest
from PIL import Image

from apps.accounts.tests.factories import ProfessionalFactory
from apps.core.tests.files import fake_image_upload, gps_exif, image_upload
from apps.services.models import ProfessionalService
from apps.services.tests.factories import OfferingFactory, ServiceFactory

pytestmark = pytest.mark.django_db

URL = "/api/v1/pro/offerings/"


def test_create_fixed_price_offering(auth_client, professional):
    service = ServiceFactory(default_duration_minutes=120)
    response = auth_client(professional).post(
        URL, {"service_id": str(service.id), "pricing_model": "fixed", "price": "250.00"}
    )

    assert response.status_code == 201, response.json()
    body = response.json()
    assert body["price"] == "250.00"
    assert body["duration_minutes"] == 120  # defaults from the catalogue service
    assert body["display_title"] == service.name


def test_quote_offerings_never_store_a_price(auth_client, professional):
    service = ServiceFactory()
    response = auth_client(professional).post(
        URL, {"service_id": str(service.id), "pricing_model": "quote", "price": "99.00"}
    )
    assert response.status_code == 201
    assert response.json()["price"] is None


@pytest.mark.parametrize("price", [None, "0", "-5", "100001"])
def test_fixed_and_hourly_need_a_sensible_price(auth_client, professional, price):
    payload = {"service_id": str(ServiceFactory().id), "pricing_model": "hourly"}
    if price is not None:
        payload["price"] = price
    response = auth_client(professional).post(URL, payload)
    assert response.status_code == 400
    assert "price" in response.json()["errors"]


def test_one_listing_per_service(auth_client, professional):
    service = ServiceFactory()
    client = auth_client(professional)
    payload = {"service_id": str(service.id), "pricing_model": "fixed", "price": "100"}
    assert client.post(URL, payload).status_code == 201
    response = client.post(URL, payload)
    assert response.status_code == 400
    assert response.json()["code"] == "duplicate"


def test_switching_to_quote_clears_price_and_service_cannot_change(auth_client, professional):
    offering = OfferingFactory(professional=professional.professional_profile)
    client = auth_client(professional)

    response = client.patch(f"{URL}{offering.id}/", {"pricing_model": "quote"})
    assert response.status_code == 200
    assert response.json()["price"] is None

    response = client.patch(f"{URL}{offering.id}/", {"service_id": str(ServiceFactory().id)})
    assert response.status_code == 400


def test_professionals_cannot_see_or_change_each_others_listings(auth_client, professional):
    other = OfferingFactory()  # belongs to a different professional
    client = auth_client(professional)

    assert client.get(URL).json() == []
    assert client.get(f"{URL}{other.id}/").status_code == 404
    assert client.patch(f"{URL}{other.id}/", {"price": "1.00"}).status_code == 404
    assert client.delete(f"{URL}{other.id}/").status_code == 404
    other.refresh_from_db()
    assert other.price == 150


def test_customers_and_anonymous_users_are_refused(auth_client, api_client, customer):
    assert api_client.get(URL).status_code == 401
    assert auth_client(customer).get(URL).status_code == 403


def test_delete_listing(auth_client, professional):
    offering = OfferingFactory(professional=professional.professional_profile)
    assert auth_client(professional).delete(f"{URL}{offering.id}/").status_code == 204
    assert not ProfessionalService.objects.filter(pk=offering.pk).exists()


def test_photo_upload_is_sanitised(auth_client, professional, settings):
    offering = OfferingFactory(professional=professional.professional_profile)
    upload = image_upload("kitchen.jpg", fmt="JPEG", exif=gps_exif())

    response = auth_client(professional).post(
        f"{URL}{offering.id}/photos/",
        {"image": upload, "caption": "Finished kitchen"},
        format="multipart",
    )

    assert response.status_code == 201, response.json()
    assert response.json()["url"].startswith("/media/services/photos/")
    stored = offering.photos.get().image
    with Image.open(io.BytesIO(stored.read())) as image:
        assert len(image.getexif()) == 0


def test_photo_upload_rejects_non_images(auth_client, professional):
    offering = OfferingFactory(professional=professional.professional_profile)
    response = auth_client(professional).post(
        f"{URL}{offering.id}/photos/", {"image": fake_image_upload()}, format="multipart"
    )
    assert response.status_code == 400
    assert "image" in response.json()["errors"]


def test_photo_limit(auth_client, professional):
    offering = OfferingFactory(professional=professional.professional_profile)
    client = auth_client(professional)
    for _ in range(6):
        assert (
            client.post(
                f"{URL}{offering.id}/photos/", {"image": image_upload()}, format="multipart"
            ).status_code
            == 201
        )
    response = client.post(
        f"{URL}{offering.id}/photos/", {"image": image_upload()}, format="multipart"
    )
    assert response.status_code == 400
    assert response.json()["code"] == "limit_reached"


def test_cannot_add_photos_to_another_professionals_listing(auth_client):
    other = OfferingFactory()
    response = auth_client(ProfessionalFactory()).post(
        f"{URL}{other.id}/photos/", {"image": image_upload()}, format="multipart"
    )
    assert response.status_code == 404
