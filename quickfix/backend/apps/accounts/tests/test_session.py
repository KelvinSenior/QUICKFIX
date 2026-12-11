"""Login, refresh-token rotation, logout and profile endpoints."""

import pytest
from rest_framework.test import APIClient

from apps.accounts.tests.factories import DEFAULT_PASSWORD, CustomerFactory

pytestmark = pytest.mark.django_db

LOGIN = "/api/v1/auth/login/"
REFRESH = "/api/v1/auth/refresh/"
LOGOUT = "/api/v1/auth/logout/"
ME = "/api/v1/me/"


def login(client: APIClient, user, password=DEFAULT_PASSWORD):
    return client.post(LOGIN, {"email": user.email, "password": password})


def test_login_returns_access_token_and_sets_refresh_cookie(api_client, customer):
    response = login(api_client, customer)

    assert response.status_code == 200
    assert response.json()["user"]["id"] == str(customer.id)
    assert response.cookies["qf_refresh"].value


def test_login_email_is_case_insensitive(api_client, customer):
    response = api_client.post(
        LOGIN, {"email": customer.email.upper(), "password": DEFAULT_PASSWORD}
    )
    assert response.status_code == 200


@pytest.mark.parametrize("email_kind", ["wrong_password", "unknown_email", "inactive"])
def test_login_failures_share_one_generic_message(api_client, email_kind):
    user = CustomerFactory(is_active=email_kind != "inactive")
    email = "nobody@example.com" if email_kind == "unknown_email" else user.email
    password = "Wrong-Password-1" if email_kind == "wrong_password" else DEFAULT_PASSWORD

    response = api_client.post(LOGIN, {"email": email, "password": password})

    assert response.status_code == 401
    assert response.json() == {
        "code": "invalid_credentials",
        "detail": "Incorrect email or password.",
    }


def test_login_is_rate_limited(api_client, customer):
    for _ in range(10):
        login(api_client, customer, password="Wrong-Password-1")
    response = login(api_client, customer)
    assert response.status_code == 429


def test_access_token_authenticates_requests(api_client, customer):
    access = login(api_client, customer).json()["access"]

    anonymous = APIClient().get(ME)
    assert anonymous.status_code == 401

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    response = api_client.get(ME)
    assert response.status_code == 200
    assert response.json()["email"] == customer.email


def test_refresh_rotates_the_refresh_token(api_client, customer):
    first = login(api_client, customer).cookies["qf_refresh"].value

    response = api_client.post(REFRESH)
    assert response.status_code == 200
    assert response.json()["access"]
    assert response.json()["user"]["email"] == customer.email
    second = response.cookies["qf_refresh"].value
    assert second and second != first

    # The rotated-out token is blacklisted and can't be replayed.
    replay = APIClient()
    replay.cookies["qf_refresh"] = first
    replayed = replay.post(REFRESH)
    assert replayed.status_code == 401
    assert replayed.json()["code"] == "session_expired"


def test_refresh_without_cookie_is_rejected(api_client):
    response = api_client.post(REFRESH)
    assert response.status_code == 401


def test_refresh_requires_csrf(customer):
    client = APIClient(enforce_csrf_checks=True)
    client.get("/api/v1/auth/csrf/")
    client.credentials(HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
    assert login(client, customer).status_code == 200

    client.credentials()  # drop the CSRF header
    assert client.post(REFRESH).status_code == 403

    client.credentials(HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
    assert client.post(REFRESH).status_code == 200


def test_refresh_fails_once_account_is_deactivated(api_client, customer):
    login(api_client, customer)
    customer.is_active = False
    customer.save()

    assert api_client.post(REFRESH).status_code == 401


def test_logout_revokes_the_refresh_token(api_client, customer):
    token = login(api_client, customer).cookies["qf_refresh"].value

    response = api_client.post(LOGOUT)
    assert response.status_code == 204
    assert response.cookies["qf_refresh"].value == ""

    replay = APIClient()
    replay.cookies["qf_refresh"] = token
    assert replay.post(REFRESH).status_code == 401


def test_me_update_normalises_phone_and_ignores_protected_fields(auth_client, customer):
    client = auth_client(customer)
    response = client.patch(
        ME,
        {
            "first_name": "Abena",
            "phone_number": "0201234567",
            "role": "admin",
            "email": "x@example.com",
        },
    )

    assert response.status_code == 200
    customer.refresh_from_db()
    assert customer.first_name == "Abena"
    assert customer.phone_number == "+233201234567"
    assert customer.role == "customer"
    assert customer.email != "x@example.com"


def test_professional_cannot_remove_phone(auth_client, professional):
    response = auth_client(professional).patch(ME, {"phone_number": ""})
    assert response.status_code == 400
