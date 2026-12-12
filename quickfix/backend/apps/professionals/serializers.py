import re

from django.urls import reverse
from rest_framework import serializers

from apps.core.fields import DocumentUploadField, SanitisedImageField, media_url
from apps.locations.geo import in_ghana
from apps.locations.regions import Region

from .models import (
    DocumentKind,
    IdType,
    ProfessionalProfile,
    ProfessionalVerification,
    ServiceArea,
    VerificationDocument,
    VerificationStatus,
)
from .selectors import profile_completion

MAX_SKILLS = 15
GHANA_CARD = re.compile(r"^GHA-\d{9}-\d$")
GENERIC_ID = re.compile(r"^[A-Z0-9][A-Z0-9-]{4,24}$")


# ------------------------------------------------------------------- service areas
class ServiceAreaSerializer(serializers.ModelSerializer):
    """A professional's own area. Coordinates are optional (filled by geocoding if not given)."""

    region_label = serializers.CharField(source="get_region_display", read_only=True)
    locality = serializers.CharField(min_length=2, max_length=120)
    radius_km = serializers.IntegerField(min_value=1, max_value=100, default=10)
    latitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    longitude = serializers.DecimalField(
        max_digits=9, decimal_places=6, required=False, allow_null=True
    )
    has_coordinates = serializers.SerializerMethodField()

    class Meta:
        model = ServiceArea
        fields = [
            "id",
            "locality",
            "region",
            "region_label",
            "radius_km",
            "latitude",
            "longitude",
            "has_coordinates",
        ]
        read_only_fields = ["id"]

    def get_has_coordinates(self, obj: ServiceArea) -> bool:
        return obj.latitude is not None and obj.longitude is not None

    def validate_locality(self, value: str) -> str:
        return " ".join(value.split())

    def validate(self, attrs: dict) -> dict:
        lat, lng = attrs.get("latitude"), attrs.get("longitude")
        if (lat is None) != (lng is None):
            raise serializers.ValidationError(
                {"latitude": ["Send both latitude and longitude, or neither."]}
            )
        if lat is not None and not in_ghana(float(lat), float(lng)):
            raise serializers.ValidationError({"latitude": ["This location is outside Ghana."]})
        return attrs


class PublicServiceAreaSerializer(serializers.ModelSerializer):
    """Public view of an area: no coordinates, which could reveal where a pro lives."""

    region_label = serializers.CharField(source="get_region_display")

    class Meta:
        model = ServiceArea
        fields = ["locality", "region", "region_label", "radius_km"]
        read_only_fields = fields


# ------------------------------------------------------------------- public profile
class ProfessionalCardSerializer(serializers.ModelSerializer):
    """Compact public summary, used on cards and service pages."""

    photo = serializers.SerializerMethodField()
    is_verified = serializers.SerializerMethodField()
    base_region_label = serializers.CharField(source="get_base_region_display")

    class Meta:
        model = ProfessionalProfile
        fields = [
            "slug",
            "display_name",
            "headline",
            "photo",
            "is_verified",
            "years_experience",
            "rating_average",
            "rating_count",
            "completed_jobs_count",
            "base_locality",
            "base_region",
            "base_region_label",
            "is_accepting_bookings",
        ]
        read_only_fields = fields

    def get_photo(self, obj: ProfessionalProfile) -> str | None:
        return media_url(obj.photo)

    def get_is_verified(self, obj: ProfessionalProfile) -> bool:
        return obj.verification_status == VerificationStatus.APPROVED


class ProfessionalListingSerializer(ProfessionalCardSerializer):
    """A card on the homepage: adds the starting price and main category."""

    from_price = serializers.DecimalField(max_digits=10, decimal_places=2, allow_null=True)
    offering_count = serializers.IntegerField()
    primary_category = serializers.CharField(allow_null=True)
    is_featured = serializers.SerializerMethodField()

    class Meta(ProfessionalCardSerializer.Meta):
        fields = [
            *ProfessionalCardSerializer.Meta.fields,
            "from_price",
            "offering_count",
            "primary_category",
            "is_featured",
        ]
        read_only_fields = fields

    def get_is_featured(self, obj: ProfessionalProfile) -> bool:
        from django.utils import timezone

        return bool(obj.featured_until and obj.featured_until > timezone.now())


class PublicProfessionalSerializer(ProfessionalCardSerializer):
    service_areas = PublicServiceAreaSerializer(many=True)
    offerings = serializers.SerializerMethodField()
    verified_since = serializers.DateTimeField(source="verified_at")
    member_since = serializers.DateTimeField(source="user.date_joined")

    class Meta(ProfessionalCardSerializer.Meta):
        fields = [
            *ProfessionalCardSerializer.Meta.fields,
            "bio",
            "skills",
            "verified_since",
            "member_since",
            "service_areas",
            "offerings",
        ]
        read_only_fields = fields

    def get_offerings(self, obj: ProfessionalProfile) -> list[dict]:
        from apps.services.serializers import OfferingSummarySerializer

        return OfferingSummarySerializer(getattr(obj, "public_offerings", []), many=True).data


# ---------------------------------------------------------------- own profile (pro)
class ProProfileSerializer(serializers.ModelSerializer):
    photo = serializers.SerializerMethodField()
    completion = serializers.SerializerMethodField()
    display_name = serializers.CharField(min_length=2, max_length=120)
    headline = serializers.CharField(max_length=120, required=False, allow_blank=True)
    bio = serializers.CharField(max_length=2000, required=False, allow_blank=True)
    years_experience = serializers.IntegerField(min_value=0, max_value=70, required=False)
    skills = serializers.ListField(
        child=serializers.CharField(min_length=2, max_length=40), required=False
    )
    base_region = serializers.ChoiceField(choices=Region.choices, required=False, allow_blank=True)

    class Meta:
        model = ProfessionalProfile
        fields = [
            "id",
            "slug",
            "display_name",
            "business_name",
            "headline",
            "bio",
            "photo",
            "years_experience",
            "skills",
            "base_locality",
            "base_region",
            "is_accepting_bookings",
            "verification_status",
            "verified_at",
            "rating_average",
            "rating_count",
            "completed_jobs_count",
            "completion",
        ]
        read_only_fields = [
            "id",
            "slug",
            "verification_status",
            "verified_at",
            "rating_average",
            "rating_count",
            "completed_jobs_count",
        ]

    def get_photo(self, obj: ProfessionalProfile) -> str | None:
        return media_url(obj.photo)

    def get_completion(self, obj: ProfessionalProfile) -> dict:
        return profile_completion(obj).as_dict()

    def validate_skills(self, skills: list[str]) -> list[str]:
        cleaned: list[str] = []
        seen: set[str] = set()
        for skill in skills:
            skill = " ".join(skill.split())
            if skill and skill.lower() not in seen:
                seen.add(skill.lower())
                cleaned.append(skill)
        if len(cleaned) > MAX_SKILLS:
            raise serializers.ValidationError(f"List up to {MAX_SKILLS} skills.")
        return cleaned

    def validate_base_locality(self, value: str) -> str:
        return " ".join(value.split())


class ProfilePhotoSerializer(serializers.Serializer):
    photo = SanitisedImageField(max_dimension=800)


# -------------------------------------------------------------------- verification
class VerificationSubmitSerializer(serializers.Serializer):
    id_type = serializers.ChoiceField(choices=IdType.choices)
    id_number = serializers.CharField(max_length=40)
    business_registration_number = serializers.CharField(
        max_length=40, required=False, allow_blank=True, default=""
    )
    id_front = DocumentUploadField()
    id_back = DocumentUploadField(required=False)
    selfie = DocumentUploadField()
    business_certificate = DocumentUploadField(required=False)
    trade_certificate = DocumentUploadField(required=False)

    def validate(self, attrs: dict) -> dict:
        number = re.sub(r"\s+", "", attrs["id_number"]).upper()
        pattern, example = (
            (GHANA_CARD, "GHA-123456789-0")
            if attrs["id_type"] == IdType.GHANA_CARD
            else (GENERIC_ID, "letters, digits and hyphens")
        )
        if not pattern.match(number):
            raise serializers.ValidationError(
                {"id_number": [f"Enter the number exactly as shown on the document ({example})."]}
            )
        attrs["id_number"] = number
        attrs["business_registration_number"] = attrs["business_registration_number"].strip()
        return attrs

    @property
    def documents(self) -> dict:
        return {
            kind: self.validated_data[kind]
            for kind in DocumentKind.values
            if self.validated_data.get(kind)
        }

    @property
    def details(self) -> dict:
        keys = ("id_type", "id_number", "business_registration_number")
        return {key: self.validated_data[key] for key in keys}


class DocumentSummarySerializer(serializers.ModelSerializer):
    kind_label = serializers.CharField(source="get_kind_display")

    class Meta:
        model = VerificationDocument
        fields = ["id", "kind", "kind_label", "content_type"]
        read_only_fields = fields


class ProVerificationSerializer(serializers.ModelSerializer):
    """What a professional sees about their own submission (ID number masked)."""

    status_label = serializers.CharField(source="get_status_display")
    id_type_label = serializers.CharField(source="get_id_type_display")
    id_number = serializers.CharField(source="masked_id_number")
    submitted_at = serializers.DateTimeField(source="created_at")
    documents = DocumentSummarySerializer(many=True)

    class Meta:
        model = ProfessionalVerification
        fields = [
            "id",
            "status",
            "status_label",
            "id_type",
            "id_type_label",
            "id_number",
            "business_registration_number",
            "submitted_at",
            "reviewed_at",
            "rejection_reason",
            "documents",
        ]
        read_only_fields = fields


# --------------------------------------------------------------------------- admin
class AdminProfessionalSummarySerializer(serializers.ModelSerializer):
    email = serializers.EmailField(source="user.email")
    phone_number = serializers.CharField(source="user.phone_number")
    full_name = serializers.CharField(source="user.full_name")
    photo = serializers.SerializerMethodField()

    class Meta:
        model = ProfessionalProfile
        fields = [
            "id",
            "slug",
            "display_name",
            "full_name",
            "email",
            "phone_number",
            "photo",
            "verification_status",
        ]
        read_only_fields = fields

    def get_photo(self, obj: ProfessionalProfile) -> str | None:
        return media_url(obj.photo)


class AdminVerificationListSerializer(serializers.ModelSerializer):
    professional = AdminProfessionalSummarySerializer()
    status_label = serializers.CharField(source="get_status_display")
    id_type_label = serializers.CharField(source="get_id_type_display")
    submitted_at = serializers.DateTimeField(source="created_at")

    class Meta:
        model = ProfessionalVerification
        fields = [
            "id",
            "status",
            "status_label",
            "id_type",
            "id_type_label",
            "submitted_at",
            "reviewed_at",
            "professional",
        ]
        read_only_fields = fields


class AdminDocumentSerializer(DocumentSummarySerializer):
    url = serializers.SerializerMethodField()

    class Meta(DocumentSummarySerializer.Meta):
        fields = [*DocumentSummarySerializer.Meta.fields, "url"]
        read_only_fields = fields

    def get_url(self, obj: VerificationDocument) -> str:
        return reverse(
            "admin-verification-document",
            kwargs={"verification_id": obj.verification_id, "pk": obj.pk},
        )


class AdminProfileReviewSerializer(serializers.ModelSerializer):
    """The profile as the reviewer needs to see it, including inactive listings."""

    photo = serializers.SerializerMethodField()
    base_region_label = serializers.CharField(source="get_base_region_display")
    service_areas = PublicServiceAreaSerializer(many=True)
    offerings = serializers.SerializerMethodField()

    class Meta:
        model = ProfessionalProfile
        fields = [
            "headline",
            "bio",
            "photo",
            "years_experience",
            "skills",
            "base_locality",
            "base_region_label",
            "business_name",
            "service_areas",
            "offerings",
        ]
        read_only_fields = fields

    def get_photo(self, obj: ProfessionalProfile) -> str | None:
        return media_url(obj.photo)

    def get_offerings(self, obj: ProfessionalProfile) -> list[dict]:
        from apps.services.serializers import OfferingSummarySerializer

        offerings = obj.offerings.select_related("service__category").prefetch_related("photos")
        return OfferingSummarySerializer(offerings, many=True).data


class AdminVerificationDetailSerializer(AdminVerificationListSerializer):
    documents = AdminDocumentSerializer(many=True)
    profile = AdminProfileReviewSerializer(source="professional")
    reviewed_by = serializers.CharField(source="reviewed_by.full_name", default=None)

    class Meta(AdminVerificationListSerializer.Meta):
        fields = [
            *AdminVerificationListSerializer.Meta.fields,
            "id_number",
            "business_registration_number",
            "rejection_reason",
            "reviewed_by",
            "documents",
            "profile",
        ]
        read_only_fields = fields


class RejectVerificationSerializer(serializers.Serializer):
    reason = serializers.CharField(min_length=10, max_length=2000)
