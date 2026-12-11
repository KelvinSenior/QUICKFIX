from decimal import Decimal

from rest_framework import serializers

from apps.core.fields import SanitisedImageField, media_url

from .models import (
    PricingModel,
    ProfessionalService,
    ProfessionalServicePhoto,
    Service,
    ServiceCategory,
)
from .selectors import active_services

MAX_PRICE = Decimal("100000")


# ----------------------------------------------------------------------- catalogue
class CategoryRefSerializer(serializers.ModelSerializer):
    class Meta:
        model = ServiceCategory
        fields = ["id", "name", "slug", "icon"]


class CategorySerializer(serializers.ModelSerializer):
    service_count = serializers.IntegerField(read_only=True)

    class Meta:
        model = ServiceCategory
        fields = ["id", "name", "slug", "description", "icon", "service_count"]


class ServiceRefSerializer(serializers.ModelSerializer):
    class Meta:
        model = Service
        fields = ["id", "name", "slug"]


class ServiceSerializer(serializers.ModelSerializer):
    category = CategoryRefSerializer(read_only=True)

    class Meta:
        model = Service
        fields = ["id", "name", "slug", "description", "default_duration_minutes", "category"]


class CategoryDetailSerializer(CategorySerializer):
    services = serializers.SerializerMethodField()

    class Meta(CategorySerializer.Meta):
        fields = [*CategorySerializer.Meta.fields, "services"]

    def get_services(self, obj: ServiceCategory) -> list[dict]:
        services = obj.services.filter(is_active=True)
        return ServiceRefSerializer(services, many=True).data


# ------------------------------------------------------------------------- photos
class OfferingPhotoSerializer(serializers.ModelSerializer):
    url = serializers.SerializerMethodField()

    class Meta:
        model = ProfessionalServicePhoto
        fields = ["id", "url", "caption"]

    def get_url(self, obj: ProfessionalServicePhoto) -> str | None:
        return media_url(obj.image)


class OfferingPhotoUploadSerializer(serializers.Serializer):
    image = SanitisedImageField()
    caption = serializers.CharField(max_length=140, required=False, allow_blank=True, default="")


# ---------------------------------------------------------------------- offerings
class OfferingSummarySerializer(serializers.ModelSerializer):
    """An offering as listed on a professional's public profile."""

    title = serializers.CharField(source="display_title")
    pricing_model_label = serializers.CharField(source="get_pricing_model_display")
    service = ServiceRefSerializer()
    category = CategoryRefSerializer(source="service.category")
    photos = OfferingPhotoSerializer(many=True)

    class Meta:
        model = ProfessionalService
        fields = [
            "id",
            "title",
            "description",
            "pricing_model",
            "pricing_model_label",
            "price",
            "currency",
            "duration_minutes",
            "service",
            "category",
            "photos",
        ]
        read_only_fields = fields


class PublicOfferingSerializer(OfferingSummarySerializer):
    """An offering with its professional, for the service details page."""

    professional = serializers.SerializerMethodField()
    service_areas = serializers.SerializerMethodField()

    class Meta(OfferingSummarySerializer.Meta):
        fields = [*OfferingSummarySerializer.Meta.fields, "professional", "service_areas"]
        read_only_fields = fields

    def get_professional(self, obj: ProfessionalService) -> dict:
        from apps.professionals.serializers import ProfessionalCardSerializer

        return ProfessionalCardSerializer(obj.professional).data

    def get_service_areas(self, obj: ProfessionalService) -> list[dict]:
        from apps.professionals.serializers import PublicServiceAreaSerializer

        return PublicServiceAreaSerializer(obj.professional.service_areas.all(), many=True).data


class ProOfferingSerializer(serializers.ModelSerializer):
    """A professional managing their own offering."""

    service = ServiceSerializer(read_only=True)
    service_id = serializers.PrimaryKeyRelatedField(
        queryset=active_services(), source="service", write_only=True
    )
    title = serializers.CharField(max_length=120, required=False, allow_blank=True)
    description = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    price = serializers.DecimalField(
        max_digits=10, decimal_places=2, required=False, allow_null=True
    )
    duration_minutes = serializers.IntegerField(min_value=15, max_value=720, required=False)
    photos = OfferingPhotoSerializer(many=True, read_only=True)
    display_title = serializers.CharField(read_only=True)

    class Meta:
        model = ProfessionalService
        fields = [
            "id",
            "service",
            "service_id",
            "title",
            "display_title",
            "description",
            "pricing_model",
            "price",
            "currency",
            "duration_minutes",
            "is_active",
            "photos",
            "created_at",
        ]
        read_only_fields = ["id", "currency", "created_at"]

    def validate_service_id(self, service: Service) -> Service:
        if self.instance and service.pk != self.instance.service_id:
            raise serializers.ValidationError(
                "The service of an existing listing can't change. Create a new listing instead."
            )
        return service

    def validate(self, attrs: dict) -> dict:
        pricing_model = attrs.get("pricing_model", getattr(self.instance, "pricing_model", None))
        if pricing_model == PricingModel.QUOTE:
            attrs["price"] = None
        else:
            price = attrs.get("price", getattr(self.instance, "price", None))
            if price is None:
                raise serializers.ValidationError({"price": ["Enter your price in GH₵."]})
            if price <= 0 or price > MAX_PRICE:
                raise serializers.ValidationError(
                    {"price": [f"Enter a price between GH₵ 1 and GH₵ {MAX_PRICE:,.0f}."]}
                )
        if not self.instance and "duration_minutes" not in attrs:
            attrs["duration_minutes"] = attrs["service"].default_duration_minutes
        return attrs
