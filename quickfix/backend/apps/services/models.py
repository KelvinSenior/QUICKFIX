import uuid

from django.db import models
from django.db.models import Q

from apps.core.models import BaseModel

MIN_DURATION_MINUTES = 15
MAX_DURATION_MINUTES = 720


class ServiceCategory(BaseModel):
    """A trade, e.g. Electrical or Plumbing. Managed by administrators."""

    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=90, unique=True)
    description = models.CharField(max_length=240, blank=True)
    icon = models.CharField(
        max_length=40, blank=True, help_text="Icon name used by the web app, e.g. 'zap'."
    )
    image = models.ImageField(
        upload_to="categories/",
        blank=True,
        help_text="Licensed photo shown on category and service cards (landscape, 1600 px).",
    )
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "name"]
        verbose_name_plural = "service categories"

    def __str__(self) -> str:
        return self.name


class Service(BaseModel):
    """A catalogue service within a category, e.g. 'Socket and switch installation'."""

    category = models.ForeignKey(ServiceCategory, on_delete=models.PROTECT, related_name="services")
    name = models.CharField(max_length=120)
    slug = models.SlugField(max_length=140, unique=True)
    description = models.TextField(blank=True)
    default_duration_minutes = models.PositiveSmallIntegerField(default=60)
    is_active = models.BooleanField(default=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["category__sort_order", "sort_order", "name"]
        constraints = [
            models.UniqueConstraint(
                fields=["category", "name"], name="services_service_unique_name"
            ),
            models.CheckConstraint(
                condition=Q(default_duration_minutes__gte=MIN_DURATION_MINUTES)
                & Q(default_duration_minutes__lte=MAX_DURATION_MINUTES),
                name="services_service_duration_range",
            ),
        ]

    def __str__(self) -> str:
        return self.name


class PricingModel(models.TextChoices):
    FIXED = "fixed", "Fixed price"
    HOURLY = "hourly", "Hourly rate"
    QUOTE = "quote", "Quotation required"


class ProfessionalService(BaseModel):
    """
    A professional's offering of a catalogue service, with their own pricing. Each
    professional prices differently: fixed, hourly or by quotation.
    """

    professional = models.ForeignKey(
        "professionals.ProfessionalProfile", on_delete=models.CASCADE, related_name="offerings"
    )
    service = models.ForeignKey(Service, on_delete=models.PROTECT, related_name="offerings")
    title = models.CharField(max_length=120, blank=True, help_text="Defaults to the service name.")
    description = models.TextField(blank=True)
    pricing_model = models.CharField(max_length=10, choices=PricingModel.choices)
    price = models.DecimalField(max_digits=10, decimal_places=2, null=True, blank=True)
    currency = models.CharField(max_length=3, default="GHS")
    duration_minutes = models.PositiveSmallIntegerField(
        default=60, help_text="Typical time the job takes; used to size booking slots."
    )
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ["service__category__sort_order", "service__sort_order", "created_at"]
        constraints = [
            models.UniqueConstraint(
                fields=["professional", "service"], name="services_offering_unique_per_pro"
            ),
            # Quotes carry no list price; fixed and hourly offerings must have one.
            models.CheckConstraint(
                condition=(Q(pricing_model="quote") & Q(price__isnull=True))
                | (Q(pricing_model__in=["fixed", "hourly"]) & Q(price__gt=0)),
                name="services_offering_price_matches_model",
            ),
            models.CheckConstraint(
                condition=Q(duration_minutes__gte=MIN_DURATION_MINUTES)
                & Q(duration_minutes__lte=MAX_DURATION_MINUTES),
                name="services_offering_duration_range",
            ),
            models.CheckConstraint(
                condition=Q(currency__regex=r"^[A-Z]{3}$"), name="services_offering_currency_iso"
            ),
        ]
        indexes = [
            models.Index(fields=["service", "is_active"], name="services_offering_service_idx"),
        ]

    def __str__(self) -> str:
        return f"{self.display_title} by {self.professional}"

    @property
    def display_title(self) -> str:
        return self.title or self.service.name


def _offering_photo_path(instance, filename: str) -> str:
    return f"services/photos/{uuid.uuid4().hex}.jpg"


class ProfessionalServicePhoto(BaseModel):
    """Photos of a professional's own work for one offering (public)."""

    offering = models.ForeignKey(
        ProfessionalService, on_delete=models.CASCADE, related_name="photos"
    )
    image = models.ImageField(upload_to=_offering_photo_path)
    caption = models.CharField(max_length=140, blank=True)
    sort_order = models.PositiveSmallIntegerField(default=0)

    class Meta:
        ordering = ["sort_order", "created_at"]

    def __str__(self) -> str:
        return self.caption or f"Photo for {self.offering}"
