"""Read queries for the catalogue. Public queries only ever return approved professionals."""

from django.db.models import Count, Prefetch, Q, QuerySet

from apps.professionals.models import VerificationStatus

from .models import ProfessionalService, ProfessionalServicePhoto, Service, ServiceCategory

PUBLIC_OFFERING_FILTER = Q(
    is_active=True,
    service__is_active=True,
    service__category__is_active=True,
    professional__verification_status=VerificationStatus.APPROVED,
    professional__user__is_active=True,
)


def active_categories() -> QuerySet[ServiceCategory]:
    """Active categories with the number of active catalogue services in each."""
    return (
        ServiceCategory.objects.filter(is_active=True)
        .annotate(service_count=Count("services", filter=Q(services__is_active=True)))
        # Explicit: Django ignores Meta.ordering on aggregate (GROUP BY) queries.
        .order_by("sort_order", "name")
    )


def active_services() -> QuerySet[Service]:
    return Service.objects.filter(is_active=True, category__is_active=True).select_related(
        "category"
    )


def public_offerings() -> QuerySet[ProfessionalService]:
    """Offerings customers may see and book."""
    return (
        ProfessionalService.objects.filter(PUBLIC_OFFERING_FILTER)
        .select_related("service__category", "professional__user")
        .prefetch_related(
            Prefetch("photos", queryset=ProfessionalServicePhoto.objects.order_by("sort_order"))
        )
    )
