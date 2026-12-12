"""Read queries for the catalogue. Public queries only ever return approved professionals."""

from django.db.models import Count, Min, Prefetch, Q, QuerySet

from apps.professionals.models import VerificationStatus

from .models import ProfessionalService, ProfessionalServicePhoto, Service, ServiceCategory


def public_offering_q(prefix: str = "") -> Q:
    """
    The single rule for what customers may see, usable from related models:
    public_offering_q("offerings__") filters a Service's or profile's offerings.
    """
    return Q(**{
        f"{prefix}is_active": True,
        f"{prefix}service__is_active": True,
        f"{prefix}service__category__is_active": True,
        f"{prefix}professional__verification_status": VerificationStatus.APPROVED,
        f"{prefix}professional__user__is_active": True,
    })


PUBLIC_OFFERING_FILTER = public_offering_q()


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


def popular_services(limit: int = 8) -> list[Service]:
    """
    Services with the most bookable listings, at most one per category so the row stays
    varied, each with its lowest listed price. (Phase 5 switches the measure to bookings.)
    """
    listed = public_offering_q("offerings__")
    ranked = (
        Service.objects.filter(is_active=True, category__is_active=True)
        .select_related("category")
        .annotate(
            offering_count=Count("offerings", filter=listed, distinct=True),
            from_price=Min("offerings__price", filter=listed),
        )
        .filter(offering_count__gt=0)
        .order_by("-offering_count", "category__sort_order", "sort_order")
    )
    picked: list[Service] = []
    seen_categories: set = set()
    for service in ranked:
        if service.category_id not in seen_categories:
            seen_categories.add(service.category_id)
            picked.append(service)
            if len(picked) == limit:
                break
    return picked


def categories_with_listings() -> QuerySet[ServiceCategory]:
    """Active categories with how many bookable listings each has."""
    return active_categories().annotate(
        offering_count=Count(
            "services__offerings", filter=public_offering_q("services__offerings__"),
            distinct=True,
        )
    )
