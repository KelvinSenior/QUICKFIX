from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class VerificationStatus(models.TextChoices):
    DRAFT = "draft", "Draft"                  # registered, onboarding not submitted
    SUBMITTED = "submitted", "Awaiting review"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    SUSPENDED = "suspended", "Suspended"


class ProfessionalProfile(BaseModel):
    """
    Public-facing professional profile. Only APPROVED profiles are listed publicly;
    approval is an administrator action (Phase 2), never something the client sets.
    Bio, skills, service areas and pricing are added in Phase 2.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="professional_profile"
    )
    display_name = models.CharField(max_length=120)
    business_name = models.CharField(max_length=160, blank=True)
    slug = models.SlugField(max_length=140, unique=True)
    verification_status = models.CharField(
        max_length=16, choices=VerificationStatus.choices, default=VerificationStatus.DRAFT
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(verification_status__in=VerificationStatus.values),
                name="professionals_profile_status_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["verification_status"], name="prof_profile_status_idx"),
        ]

    def __str__(self) -> str:
        return self.display_name
