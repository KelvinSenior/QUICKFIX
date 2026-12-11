import pytest
from django.core.exceptions import ValidationError
from rest_framework.test import APIRequestFactory

from apps.accounts.tests.factories import AdminFactory, CustomerFactory, ProfessionalFactory
from apps.core import audit
from apps.core.models import AuditLog
from apps.core.permissions import IsCustomer, IsPlatformAdmin, IsProfessional
from apps.core.validators import normalize_phone_number


@pytest.mark.parametrize(
    ("raw", "expected"),
    [
        ("024 123 4567", "+233241234567"),
        ("0241234567", "+233241234567"),
        ("233241234567", "+233241234567"),
        ("+233 (24) 123-4567", "+233241234567"),
        ("00447911123456", "+447911123456"),
    ],
)
def test_phone_numbers_are_normalised_to_e164(raw, expected):
    assert normalize_phone_number(raw) == expected


@pytest.mark.parametrize("raw", ["", "12345", "+23324123", "+2332412345678", "phone"])
def test_invalid_phone_numbers_are_rejected(raw):
    with pytest.raises(ValidationError):
        normalize_phone_number(raw)


@pytest.mark.django_db
def test_audit_log_entries_are_immutable():
    admin = AdminFactory()
    target = CustomerFactory()
    entry = audit.record(
        actor=admin, action="user.suspended", target=target, metadata={"reason": "test"}
    )

    assert entry.target_type == "accounts.user"
    assert entry.target_id == str(target.pk)

    entry.action = "tampered"
    with pytest.raises(PermissionError):
        entry.save()
    with pytest.raises(PermissionError):
        entry.delete()
    assert AuditLog.objects.get(pk=entry.pk).action == "user.suspended"


@pytest.mark.django_db
@pytest.mark.parametrize(
    ("permission", "allowed"),
    [(IsCustomer, "customer"), (IsProfessional, "professional"), (IsPlatformAdmin, "admin")],
)
def test_role_permissions_only_admit_their_role(permission, allowed):
    users = {
        "customer": CustomerFactory(),
        "professional": ProfessionalFactory(),
        "admin": AdminFactory(),
    }
    request = APIRequestFactory().get("/")
    for role, user in users.items():
        request.user = user
        assert permission().has_permission(request, None) is (role == allowed)

    users[allowed].is_active = False
    request.user = users[allowed]
    assert permission().has_permission(request, None) is False


@pytest.mark.django_db
def test_health_endpoint_reports_dependencies(api_client):
    response = api_client.get("/api/v1/health/")
    assert response.status_code == 200
    assert response.json() == {"status": "ok", "database": "ok", "cache": "ok"}


@pytest.mark.django_db
def test_unknown_routes_and_errors_use_the_standard_error_shape(api_client):
    response = api_client.get("/api/v1/me/")
    assert response.status_code == 401
    assert set(response.json()) == {"code", "detail"}


@pytest.mark.django_db
def test_openapi_schema_generates(api_client):
    response = api_client.get("/api/schema/")
    assert response.status_code == 200
