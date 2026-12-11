from smtplib import SMTPException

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
