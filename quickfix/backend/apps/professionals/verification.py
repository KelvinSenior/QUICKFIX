"""
The professional verification workflow. Only administrators can approve or reject, and
every decision is written to the audit log.

    draft ──submit──▶ submitted ──approve──▶ approved
      ▲                    └─────reject───▶ rejected ──resubmit──▶ submitted
"""

from django.core.files.base import ContentFile
from django.db import transaction
from django.http import HttpRequest
from django.utils import timezone

from apps.accounts.models import User
from apps.core import audit
from apps.core.exceptions import ConflictError, ServiceError

from .models import (
    DocumentKind,
    ProfessionalProfile,
    ProfessionalVerification,
    SubmissionStatus,
    VerificationDocument,
    VerificationStatus,
)
from .selectors import profile_completion
from .tasks import send_verification_decision_email

REQUIRED_DOCUMENTS = (DocumentKind.ID_FRONT, DocumentKind.SELFIE)
SUBMITTABLE_FROM = (VerificationStatus.DRAFT, VerificationStatus.REJECTED)


def _content_type(file: ContentFile) -> str:
    return "application/pdf" if file.name.endswith(".pdf") else "image/jpeg"


@transaction.atomic
def submit_verification(
    *,
    profile: ProfessionalProfile,
    id_type: str,
    id_number: str,
    business_registration_number: str = "",
    documents: dict[str, ContentFile],
) -> ProfessionalVerification:
    profile = ProfessionalProfile.objects.select_for_update().get(pk=profile.pk)
    if profile.verification_status not in SUBMITTABLE_FROM:
        raise ConflictError(
            "Your profile has already been submitted for review.", code="already_submitted"
        )
    if not profile_completion(profile).can_submit:
        raise ServiceError(
            "Complete your profile, add at least one service and one service area before "
            "submitting.",
            code="profile_incomplete",
        )
    missing = [kind for kind in REQUIRED_DOCUMENTS if kind not in documents]
    if missing:
        raise ServiceError(
            f"Upload the required document: {DocumentKind(missing[0]).label}.",
            code="documents_missing",
            field=missing[0],
        )

    verification = ProfessionalVerification.objects.create(
        professional=profile,
        id_type=id_type,
        id_number=id_number,
        business_registration_number=business_registration_number,
    )
    for kind, file in documents.items():
        document = VerificationDocument(
            verification=verification, kind=kind, content_type=_content_type(file)
        )
        document.file.save(file.name, file, save=False)
        document.save()

    profile.verification_status = VerificationStatus.SUBMITTED
    profile.save(update_fields=["verification_status", "updated_at"])
    return verification


def _lock_pending(verification: ProfessionalVerification) -> ProfessionalVerification:
    locked = ProfessionalVerification.objects.select_for_update().get(pk=verification.pk)
    if locked.status != SubmissionStatus.PENDING:
        raise ConflictError("This submission has already been reviewed.", code="already_reviewed")
    return locked


@transaction.atomic
def approve_verification(
    *, verification: ProfessionalVerification, admin: User, request: HttpRequest | None = None
) -> ProfessionalVerification:
    verification = _lock_pending(verification)
    now = timezone.now()
    verification.status = SubmissionStatus.APPROVED
    verification.reviewed_by = admin
    verification.reviewed_at = now
    verification.save(update_fields=["status", "reviewed_by", "reviewed_at", "updated_at"])

    profile = ProfessionalProfile.objects.select_for_update().get(pk=verification.professional_id)
    profile.verification_status = VerificationStatus.APPROVED
    profile.verified_at = profile.verified_at or now
    profile.save(update_fields=["verification_status", "verified_at", "updated_at"])

    audit.record(actor=admin, action="professional.verification_approved", target=profile,
                 metadata={"verification_id": str(verification.pk)}, request=request)
    verification_id = str(verification.pk)
    transaction.on_commit(lambda: send_verification_decision_email.delay(verification_id))
    return verification


@transaction.atomic
def reject_verification(
    *,
    verification: ProfessionalVerification,
    admin: User,
    reason: str,
    request: HttpRequest | None = None,
) -> ProfessionalVerification:
    reason = reason.strip()
    if len(reason) < 10:
        raise ServiceError(
            "Explain the reason so the professional knows what to fix (at least 10 characters).",
            code="reason_required",
            field="reason",
        )
    verification = _lock_pending(verification)
    verification.status = SubmissionStatus.REJECTED
    verification.reviewed_by = admin
    verification.reviewed_at = timezone.now()
    verification.rejection_reason = reason
    verification.save(
        update_fields=["status", "reviewed_by", "reviewed_at", "rejection_reason", "updated_at"]
    )

    profile = ProfessionalProfile.objects.select_for_update().get(pk=verification.professional_id)
    profile.verification_status = VerificationStatus.REJECTED
    profile.save(update_fields=["verification_status", "updated_at"])

    audit.record(actor=admin, action="professional.verification_rejected", target=profile,
                 metadata={"verification_id": str(verification.pk), "reason": reason},
                 request=request)
    verification_id = str(verification.pk)
    transaction.on_commit(lambda: send_verification_decision_email.delay(verification_id))
    return verification
