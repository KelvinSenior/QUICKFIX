from smtplib import SMTPException

import httpx
from celery import shared_task
from django.conf import settings
from django.core.mail import send_mail
from django.template.loader import render_to_string


@shared_task(autoretry_for=(SMTPException, ConnectionError), retry_backoff=True, max_retries=5)
def send_verification_decision_email(verification_id: str) -> None:
    from .models import ProfessionalVerification, SubmissionStatus

    verification = (
        ProfessionalVerification.objects.select_related("professional__user")
        .filter(pk=verification_id)
        .first()
    )
    if verification is None or verification.status == SubmissionStatus.PENDING:
        return
    user = verification.professional.user
    approved = verification.status == SubmissionStatus.APPROVED
    context = {
        "first_name": user.first_name,
        "approved": approved,
        "reason": verification.rejection_reason,
        "dashboard_url": f"{settings.FRONTEND_URL}/pro",
    }
    subject = (
        "You're verified on Quickfix" if approved else "Update needed for your Quickfix profile"
    )
    send_mail(
        subject=subject,
        message=render_to_string("professionals/email/verification_decision.txt", context),
        html_message=render_to_string("professionals/email/verification_decision.html", context),
        from_email=None,
        recipient_list=[user.email],
    )


@shared_task(
    autoretry_for=(ConnectionError, TimeoutError, httpx.HTTPError),
    retry_backoff=True,
    max_retries=5,
)
def geocode_service_area(area_id: str) -> None:
    """Fill in coordinates for a service area from its name (needs GOOGLE_MAPS_SERVER_KEY)."""
    from apps.locations import geocoding

    from .models import ServiceArea

    area = ServiceArea.objects.filter(pk=area_id, latitude__isnull=True).first()
    if area is None or not geocoding.is_configured():
        return
    result = geocoding.geocode(f"{area.locality}, {area.get_region_display()} Region, Ghana")
    if result is None:
        return
    # Only write if nobody set coordinates meanwhile.
    ServiceArea.objects.filter(pk=area.pk, latitude__isnull=True).update(
        latitude=round(result.latitude, 6), longitude=round(result.longitude, 6)
    )
