import re

import pytest
from django.core import mail
from rest_framework.test import APIClient

from apps.accounts.tests.factories import DEFAULT_PASSWORD

pytestmark = pytest.mark.django_db

CHANGE = "/api/v1/auth/password/change/"
RESET = "/api/v1/auth/password/reset/"
CONFIRM = "/api/v1/auth/password/reset/confirm/"
LOGIN = "/api/v1/auth/login/"
REFRESH = "/api/v1/auth/refresh/"


def signed_in_client(user) -> tuple[APIClient, str]:
    client = APIClient()
    response = client.post(LOGIN, {"email": user.email, "password": DEFAULT_PASSWORD})
    client.credentials(HTTP_AUTHORIZATION=f"Bearer {response.json()['access']}")
    return client, response.cookies["qf_refresh"].value


def test_change_password_requires_current_password(customer):
    client, _ = signed_in_client(customer)
    response = client.post(
        CHANGE, {"current_password": "wrong", "new_password": "Brand-New-Pass-9"}
    )

    assert response.status_code == 400
    assert response.json()["errors"] == {
        "current_password": ["Your current password is incorrect."]
    }


def test_change_password_signs_out_other_sessions(customer):
    other_device, other_refresh = signed_in_client(customer)
    client, _ = signed_in_client(customer)

    response = client.post(
        CHANGE, {"current_password": DEFAULT_PASSWORD, "new_password": "Brand-New-Pass-9"}
    )
    assert response.status_code == 200
    assert response.cookies["qf_refresh"].value  # this session continues

    customer.refresh_from_db()
    assert customer.check_password("Brand-New-Pass-9")

    stale = APIClient()
    stale.cookies["qf_refresh"] = other_refresh
    assert stale.post(REFRESH).status_code == 401


def test_password_reset_full_flow(api_client, customer, django_capture_on_commit_callbacks):
    with django_capture_on_commit_callbacks(execute=True):
        response = api_client.post(RESET, {"email": customer.email.upper()})
    assert response.status_code == 202
    assert len(mail.outbox) == 1
    message = mail.outbox[0]
    assert message.to == [customer.email]

    match = re.search(r"uid=([\w-]+)&token=([\w-]+)", message.body)
    assert match, message.body
    uid, token = match.groups()

    response = api_client.post(
        CONFIRM, {"uid": uid, "token": token, "new_password": "Reset-Works-2026"}
    )
    assert response.status_code == 204
    customer.refresh_from_db()
    assert customer.check_password("Reset-Works-2026")

    # Links are single-use: the token is tied to the old password hash.
    again = api_client.post(
        CONFIRM, {"uid": uid, "token": token, "new_password": "Another-Pass-2026"}
    )
    assert again.status_code == 400
    assert again.json()["code"] == "invalid_reset_link"


def test_password_reset_does_not_reveal_unknown_emails(
    api_client, django_capture_on_commit_callbacks
):
    with django_capture_on_commit_callbacks(execute=True):
        response = api_client.post(RESET, {"email": "nobody@example.com"})

    assert response.status_code == 202
    assert len(mail.outbox) == 0


def test_password_reset_rejects_bad_token(api_client, customer):
    response = api_client.post(
        CONFIRM, {"uid": "bad", "token": "bad", "new_password": "Reset-Works-2026"}
    )
    assert response.status_code == 400
    assert response.json()["code"] == "invalid_reset_link"
