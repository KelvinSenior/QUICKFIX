from dataclasses import asdict, dataclass

from django.db.models import Prefetch, QuerySet

from apps.services.selectors import PUBLIC_OFFERING_FILTER

from .models import ProfessionalProfile, ProfessionalVerification, VerificationStatus

MIN_BIO_LENGTH = 40


def public_professionals() -> QuerySet[ProfessionalProfile]:
    """Professionals customers may see: approved, with an active account."""
    from apps.services.models import ProfessionalService

    return (
        ProfessionalProfile.objects.filter(
            verification_status=VerificationStatus.APPROVED, user__is_active=True
        )
        .select_related("user")
        .prefetch_related(
            "service_areas",
            Prefetch(
                "offerings",
                queryset=ProfessionalService.objects.filter(PUBLIC_OFFERING_FILTER)
                .select_related("service__category")
                .prefetch_related("photos"),
                to_attr="public_offerings",
            ),
        )
    )


@dataclass(frozen=True)
class ProfileCompletion:
    """Onboarding checklist. Submission for verification needs the first three steps."""

    profile: bool
    services: bool
    service_areas: bool
    submitted: bool

    @property
    def can_submit(self) -> bool:
        return self.profile and self.services and self.service_areas

    def as_dict(self) -> dict:
        return {**asdict(self), "can_submit": self.can_submit}


def profile_details_complete(profile: ProfessionalProfile) -> bool:
    return bool(
        profile.photo
        and profile.headline.strip()
        and len(profile.bio.strip()) >= MIN_BIO_LENGTH
        and profile.base_locality.strip()
        and profile.base_region
    )


def profile_completion(profile: ProfessionalProfile) -> ProfileCompletion:
    return ProfileCompletion(
        profile=profile_details_complete(profile),
        services=profile.offerings.filter(is_active=True, service__is_active=True).exists(),
        service_areas=profile.service_areas.exists(),
        submitted=profile.verification_status
        in (VerificationStatus.SUBMITTED, VerificationStatus.APPROVED),
    )


def latest_verification(profile: ProfessionalProfile) -> ProfessionalVerification | None:
    return profile.verifications.order_by("-created_at").first()


def verification_queue(status: str | None = None) -> QuerySet[ProfessionalVerification]:
    qs = ProfessionalVerification.objects.select_related(
        "professional__user", "reviewed_by"
    ).prefetch_related("documents")
    if status:
        qs = qs.filter(status=status)
    # Oldest pending first, so nobody waits longest.
    return qs.order_by("created_at") if status == "pending" else qs.order_by("-created_at")
