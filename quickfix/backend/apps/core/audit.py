from typing import Any

from django.db import models
from django.http import HttpRequest

from .models import AuditLog


def client_ip(request: HttpRequest | None) -> str | None:
    """
    The connecting address. Behind a reverse proxy, the proxy must set REMOTE_ADDR
    (e.g. uvicorn --proxy-headers with --forwarded-allow-ips); we never trust a raw
    X-Forwarded-For header here because clients can forge it.
    """
    if request is None:
        return None
    return request.META.get("REMOTE_ADDR") or None


def record(
    *,
    actor,
    action: str,
    target: models.Model,
    metadata: dict[str, Any] | None = None,
    request: HttpRequest | None = None,
) -> AuditLog:
    return AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=action,
        target_type=target._meta.label_lower,
        target_id=str(target.pk),
        metadata=metadata or {},
        ip_address=client_ip(request),
    )
