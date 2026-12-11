import pytest
from django.core.cache import cache
from rest_framework.test import APIClient

from apps.accounts.tests.factories import CustomerFactory, ProfessionalFactory


@pytest.fixture(autouse=True)
def _clear_cache():
    # Throttle counters live in the cache; isolate them between tests.
    cache.clear()
    yield
    cache.clear()


@pytest.fixture
def api_client() -> APIClient:
    return APIClient()


@pytest.fixture
def csrf_client() -> APIClient:
    """A client that enforces CSRF exactly like a browser session would."""
    client = APIClient(enforce_csrf_checks=True)
    client.get("/api/v1/auth/csrf/")
    client.credentials(HTTP_X_CSRFTOKEN=client.cookies["csrftoken"].value)
    return client


@pytest.fixture
def customer(db):
    return CustomerFactory()


@pytest.fixture
def professional(db):
    return ProfessionalFactory()


@pytest.fixture
def auth_client(api_client):
    """Return a function that authenticates the api_client as the given user."""

    def _login(user) -> APIClient:
        api_client.force_authenticate(user=user)
        return api_client

    return _login
