import uuid

from django.conf import settings
from django.contrib.postgres.fields import ArrayField
from django.db import models
from django.db.models.functions import Lower

from apps.core.models import BaseModel
from apps.core.storage import private_storage
from apps.locations.regions import Region


class VerificationStatus(models.TextChoices):
    """Where a professional is in the approval process. Drives public visibility."""

    DRAFT = "draft", "Draft"  # registered, not yet submitted
    SUBMITTED = "submitted", "Awaiting review"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"
    SUSPENDED = "suspended", "Suspended"


def _profile_photo_path(instance, filename: str) -> str:
    return f"professionals/photos/{uuid.uuid4().hex}.jpg"


class ProfessionalProfile(BaseModel):
    """
    A professional's public profile. Only APPROVED profiles of active users are listed
    publicly (see selectors.public_professionals). Approval is an administrator action
    recorded in ProfessionalVerification and the audit log.
    """

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="professional_profile"
    )
    display_name = models.CharField(max_length=120)
    business_name = models.CharField(max_length=160, blank=True)
    slug = models.SlugField(max_length=140, unique=True)

    headline = models.CharField(max_length=120, blank=True)
    bio = models.TextField(blank=True)
    photo = models.ImageField(upload_to=_profile_photo_path, blank=True)
    years_experience = models.PositiveSmallIntegerField(default=0)
    skills = ArrayField(models.CharField(max_length=40), default=list, blank=True)
    base_locality = models.CharField(max_length=120, blank=True)
    base_region = models.CharField(max_length=24, choices=Region.choices, blank=True)
    is_accepting_bookings = models.BooleanField(default=True)
    featured_until = models.DateTimeField(
        null=True,
        blank=True,
        help_text="Shown in 'Featured professionals' until this time (set by administrators).",
    )

    verification_status = models.CharField(
        max_length=16, choices=VerificationStatus.choices, default=VerificationStatus.DRAFT
    )
    verified_at = models.DateTimeField(null=True, blank=True)

    # Denormalised counters, maintained by the reviews and bookings apps.
    rating_average = models.DecimalField(max_digits=3, decimal_places=2, default=0)
    rating_count = models.PositiveIntegerField(default=0)
    completed_jobs_count = models.PositiveIntegerField(default=0)

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(verification_status__in=VerificationStatus.values),
                name="professionals_profile_status_valid",
            ),
            models.CheckConstraint(
                condition=models.Q(years_experience__lte=70),
                name="professionals_profile_experience_range",
            ),
            models.CheckConstraint(
                condition=models.Q(rating_average__gte=0, rating_average__lte=5),
                name="professionals_profile_rating_range",
            ),
            models.CheckConstraint(
                condition=models.Q(base_region="") | models.Q(base_region__in=Region.values),
                name="professionals_profile_region_valid",
            ),
        ]
        indexes = [
            models.Index(fields=["verification_status"], name="prof_profile_status_idx"),
        ]

    def __str__(self) -> str:
        return self.display_name

    @property
    def is_publicly_listed(self) -> bool:
        return self.verification_status == VerificationStatus.APPROVED and self.user.is_active


class ServiceArea(BaseModel):
    """
    A locality a professional covers, as a named area plus a radius. Coordinates are
    optional until maps are configured (Phase 3) and are never exposed publicly.
    """

    professional = models.ForeignKey(
        ProfessionalProfile, on_delete=models.CASCADE, related_name="service_areas"
    )
    locality = models.CharField(max_length=120)
    region = models.CharField(max_length=24, choices=Region.choices)
    latitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    longitude = models.DecimalField(max_digits=9, decimal_places=6, null=True, blank=True)
    radius_km = models.PositiveSmallIntegerField(default=10)

    class Meta:
        ordering = ["region", "locality"]
        constraints = [
            models.UniqueConstraint(
                "professional", Lower("locality"), "region",
                name="professionals_area_unique_per_pro",
            ),
            models.CheckConstraint(
                condition=models.Q(radius_km__gte=1, radius_km__lte=100),
                name="professionals_area_radius_range",
            ),
            models.CheckConstraint(
                condition=models.Q(region__in=Region.values), name="professionals_area_region_valid"
            ),
        ]

    def __str__(self) -> str:
        return f"{self.locality}, {self.get_region_display()}"


class IdType(models.TextChoices):
    GHANA_CARD = "ghana_card", "Ghana Card"
    PASSPORT = "passport", "Passport"
    DRIVERS_LICENCE = "drivers_licence", "Driver's licence"
    VOTER_ID = "voter_id", "Voter ID card"


class SubmissionStatus(models.TextChoices):
    PENDING = "pending", "Pending review"
    APPROVED = "approved", "Approved"
    REJECTED = "rejected", "Rejected"


class ProfessionalVerification(BaseModel):
    """
    One submission of identity details for review. Each resubmission is a new row, so
    the history of decisions is preserved. At most one submission is pending at a time.
    """

    professional = models.ForeignKey(
        ProfessionalProfile, on_delete=models.CASCADE, related_name="verifications"
    )
    id_type = models.CharField(max_length=20, choices=IdType.choices)
    id_number = models.CharField(max_length=40)
    business_registration_number = models.CharField(max_length=40, blank=True)
    status = models.CharField(
        max_length=12, choices=SubmissionStatus.choices, default=SubmissionStatus.PENDING
    )
    reviewed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="+",
    )
    reviewed_at = models.DateTimeField(null=True, blank=True)
    rejection_reason = models.TextField(blank=True)

    class Meta:
        ordering = ["-created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["professional"],
                condition=models.Q(status="pending"),
                name="professionals_one_pending_verification",
            ),
            models.CheckConstraint(
                condition=~models.Q(status="rejected") | ~models.Q(rejection_reason=""),
                name="professionals_rejection_needs_reason",
            ),
        ]
        indexes = [models.Index(fields=["status", "created_at"], name="prof_verif_queue_idx")]

    def __str__(self) -> str:
        return f"{self.professional} ({self.get_status_display()})"

    @property
    def masked_id_number(self) -> str:
        visible = self.id_number[-4:]
        return "•" * max(len(self.id_number) - 4, 0) + visible


class DocumentKind(models.TextChoices):
    ID_FRONT = "id_front", "ID document (front)"
    ID_BACK = "id_back", "ID document (back)"
    SELFIE = "selfie", "Photo holding the ID"
    BUSINESS_CERTIFICATE = "business_certificate", "Business registration certificate"
    TRADE_CERTIFICATE = "trade_certificate", "Trade or professional certificate"


def _document_path(instance, filename: str) -> str:
    ext = filename.rsplit(".", 1)[-1].lower() if "." in filename else "bin"
    return f"verification/{instance.verification.professional_id}/{uuid.uuid4().hex}.{ext}"


class VerificationDocument(BaseModel):
    """An identity or business document. Stored privately; admins view it via the API."""

    verification = models.ForeignKey(
        ProfessionalVerification, on_delete=models.CASCADE, related_name="documents"
    )
    kind = models.CharField(max_length=24, choices=DocumentKind.choices)
    file = models.FileField(upload_to=_document_path, storage=private_storage)
    content_type = models.CharField(max_length=40)

    class Meta:
        ordering = ["created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["verification", "kind"], name="professionals_document_unique_kind"
            ),
        ]

    def __str__(self) -> str:
        return self.get_kind_display()
