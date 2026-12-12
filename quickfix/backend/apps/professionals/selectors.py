from dataclasses import asdict, dataclass

from django.db.models import Count, Exists, Min, OuterRef, Prefetch, Q, QuerySet, Subquery
from django.utils import timezone

from apps.services.selectors import PUBLIC_OFFERING_FILTER, public_offering_q

from .models import (
    ProfessionalProfile,
    ProfessionalVerification,
    ServiceArea,
    VerificationStatus,
)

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


def listed_professionals(region: str = "") -> QuerySet[ProfessionalProfile]:
    """
    Approved professionals with at least one bookable listing, annotated for cards:
    starting price, number of listings and their main category.
    """
    from apps.services.models import ProfessionalService

    listed = public_offering_q("offerings__")
    first_category = (
        ProfessionalService.objects.filter(PUBLIC_OFFERING_FILTER, professional=OuterRef("pk"))
        .order_by("created_at")
        .values("service__category__name")[:1]
    )
    qs = (
        ProfessionalProfile.objects.filter(
            verification_status=VerificationStatus.APPROVED, user__is_active=True
        )
        .annotate(
            offering_count=Count("offerings", filter=listed, distinct=True),
            from_price=Min("offerings__price", filter=listed),
            primary_category=Subquery(first_category),
        )
        .filter(offering_count__gt=0)
    )
    if region:
        in_region = ServiceArea.objects.filter(professional=OuterRef("pk"), region=region)
        qs = qs.filter(Exists(in_region) | Q(base_region=region))
    return qs


def featured_professionals(region: str = "", limit: int = 8) -> QuerySet[ProfessionalProfile]:
    return (
        listed_professionals(region)
        .filter(featured_until__gt=timezone.now())
        .order_by("-rating_average", "-rating_count", "pk")[:limit]
    )


def top_rated_professionals(region: str = "", limit: int = 8) -> QuerySet[ProfessionalProfile]:
    return (
        listed_professionals(region)
        .filter(rating_count__gt=0)
        .order_by("-rating_average", "-rating_count", "pk")[:limit]
    )


def newest_professionals(region: str = "", limit: int = 8) -> QuerySet[ProfessionalProfile]:
    return listed_professionals(region).order_by("-verified_at", "pk")[:limit]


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
