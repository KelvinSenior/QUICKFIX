import pytest

from apps.accounts.models import Role, User
from apps.professionals.models import VerificationStatus

pytestmark = pytest.mark.django_db

CUSTOMER_URL = "/api/v1/auth/register/customer/"
PRO_URL = "/api/v1/auth/register/professional/"


def payload(**overrides):
    data = {
        "first_name": "Ama",
        "last_name": "Owusu",
        "email": "Ama.Owusu@Example.com",
        "password": "Sunny-Accra-2026",
    }
    data.update(overrides)
    return data


def test_customer_registration_creates_account_profile_and_session(api_client):
    response = api_client.post(CUSTOMER_URL, payload(phone_number="024 123 4567"))

    assert response.status_code == 201
    body = response.json()
    assert body["access"]
    assert body["user"]["email"] == "ama.owusu@example.com"
    assert body["user"]["role"] == Role.CUSTOMER
    assert body["user"]["phone_number"] == "+233241234567"

    user = User.objects.get(email="ama.owusu@example.com")
    assert hasattr(user, "customer_profile")
    assert user.check_password("Sunny-Accra-2026")

    cookie = response.cookies["qf_refresh"]
    assert cookie["httponly"]
    assert cookie["path"] == "/api/v1/auth/"
    assert cookie["samesite"] == "Strict"


def test_role_cannot_be_chosen_by_the_client(api_client):
    response = api_client.post(CUSTOMER_URL, payload(role="admin", is_staff=True))

    assert response.status_code == 201
    user = User.objects.get(email="ama.owusu@example.com")
    assert user.role == Role.CUSTOMER
    assert not user.is_staff


def test_duplicate_email_is_rejected_case_insensitively(api_client, customer):
    response = api_client.post(CUSTOMER_URL, payload(email=customer.email.upper()))

    assert response.status_code == 400
    body = response.json()
    assert body["code"] == "validation_error"
    assert "email" in body["errors"]


@pytest.mark.parametrize("password", ["short", "1234567890123", "password123"])
def test_weak_passwords_are_rejected(api_client, password):
    response = api_client.post(CUSTOMER_URL, payload(password=password))

    assert response.status_code == 400
    assert "password" in response.json()["errors"]


def test_invalid_phone_is_rejected(api_client):
    response = api_client.post(CUSTOMER_URL, payload(phone_number="12345"))

    assert response.status_code == 400
    assert "phone_number" in response.json()["errors"]


def test_professional_registration_creates_unverified_profile(api_client):
    response = api_client.post(
        PRO_URL, payload(phone_number="+233 24 400 0101", business_name="Owusu Electricals")
    )

    assert response.status_code == 201
    pro = response.json()["user"]["professional"]
    assert pro["display_name"] == "Owusu Electricals"
    assert pro["verification_status"] == VerificationStatus.DRAFT
    assert pro["slug"].startswith("owusu-electricals-")


def test_professional_registration_requires_phone(api_client):
    response = api_client.post(PRO_URL, payload())

    assert response.status_code == 400
    assert "phone_number" in response.json()["errors"]


def test_duplicate_phone_is_rejected(api_client, professional):
    response = api_client.post(PRO_URL, payload(phone_number=professional.phone_number))

    assert response.status_code == 400
    assert "phone_number" in response.json()["errors"]


def test_registration_requires_csrf_token():
    from rest_framework.test import APIClient

    client = APIClient(enforce_csrf_checks=True)
    response = client.post(CUSTOMER_URL, payload())

    assert response.status_code == 403
    assert not User.objects.filter(email="ama.owusu@example.com").exists()


def test_registration_with_csrf_token_succeeds(csrf_client):
    assert csrf_client.post(CUSTOMER_URL, payload()).status_code == 201
