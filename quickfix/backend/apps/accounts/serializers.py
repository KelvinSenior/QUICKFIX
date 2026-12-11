from django.contrib.auth import password_validation
from django.core.exceptions import ValidationError as DjangoValidationError
from rest_framework import serializers

from apps.core.validators import normalize_phone_number

from .models import Role, User


class PhoneNumberField(serializers.CharField):
    """Accepts local Ghanaian or international formats; stores E.164. Blank means none."""

    def __init__(self, **kwargs):
        kwargs.setdefault("max_length", 32)
        super().__init__(**kwargs)

    def run_validation(self, data=serializers.empty):
        # CharField returns "" for blank input before to_internal_value runs; we want
        # None so the unique, nullable column and the "must keep a phone" rules apply.
        if isinstance(data, str) and not data.strip():
            data = None
        return super().run_validation(data)

    def to_internal_value(self, data):
        value = super().to_internal_value(data).strip()
        if not value:
            return None
        try:
            return normalize_phone_number(value)
        except DjangoValidationError as exc:
            raise serializers.ValidationError(exc.messages) from exc


def _validate_new_password(password: str, user: User) -> str:
    try:
        password_validation.validate_password(password, user)
    except DjangoValidationError as exc:
        raise serializers.ValidationError(list(exc.messages)) from exc
    return password


def _ensure_phone_free(phone: str | None, exclude: User | None = None) -> str | None:
    if phone:
        qs = User.objects.filter(phone_number=phone)
        if exclude is not None:
            qs = qs.exclude(pk=exclude.pk)
        if qs.exists():
            raise serializers.ValidationError("This phone number is already linked to an account.")
    return phone


class ProfessionalSummarySerializer(serializers.Serializer):
    slug = serializers.CharField()
    display_name = serializers.CharField()
    verification_status = serializers.CharField()


class UserSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    email_verified = serializers.SerializerMethodField()
    professional = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            "id",
            "email",
            "first_name",
            "last_name",
            "full_name",
            "phone_number",
            "role",
            "date_joined",
            "email_verified",
            "professional",
        ]
        read_only_fields = fields

    def get_email_verified(self, obj: User) -> bool:
        return obj.email_verified_at is not None

    def get_professional(self, obj: User) -> dict | None:
        if obj.role != Role.PROFESSIONAL or not hasattr(obj, "professional_profile"):
            return None
        return ProfessionalSummarySerializer(obj.professional_profile).data


class AuthResponseSerializer(serializers.Serializer):
    """Documentation-only: the body returned by login, register and refresh."""

    access = serializers.CharField()
    user = UserSerializer()


class _RegisterBaseSerializer(serializers.Serializer):
    first_name = serializers.CharField(max_length=150, trim_whitespace=True)
    last_name = serializers.CharField(max_length=150, trim_whitespace=True)
    email = serializers.EmailField(max_length=254)
    phone_number = PhoneNumberField(required=False, allow_blank=True, allow_null=True)
    password = serializers.CharField(write_only=True, trim_whitespace=False, max_length=128)

    def validate_email(self, value: str) -> str:
        value = value.strip().lower()
        if User.objects.filter(email=value).exists():
            raise serializers.ValidationError("An account with this email already exists.")
        return value

    def validate_phone_number(self, value: str | None) -> str | None:
        return _ensure_phone_free(value)

    def validate(self, attrs: dict) -> dict:
        candidate = User(
            email=attrs["email"], first_name=attrs["first_name"], last_name=attrs["last_name"]
        )
        try:
            _validate_new_password(attrs["password"], candidate)
        except serializers.ValidationError as exc:
            raise serializers.ValidationError({"password": exc.detail}) from exc
        return attrs


class CustomerRegistrationSerializer(_RegisterBaseSerializer):
    pass


class ProfessionalRegistrationSerializer(_RegisterBaseSerializer):
    phone_number = PhoneNumberField()  # required: customers need a way to reach pros
    business_name = serializers.CharField(
        max_length=160, required=False, allow_blank=True, default=""
    )


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False, max_length=128)


class ProfileUpdateSerializer(serializers.ModelSerializer):
    phone_number = PhoneNumberField(required=False, allow_blank=True, allow_null=True)

    class Meta:
        model = User
        fields = ["first_name", "last_name", "phone_number"]
        extra_kwargs = {"first_name": {"required": False}, "last_name": {"required": False}}

    def validate_phone_number(self, value: str | None) -> str | None:
        if value is None and self.instance and self.instance.is_professional:
            raise serializers.ValidationError("Professionals must keep a phone number on file.")
        return _ensure_phone_free(value, exclude=self.instance)


class PasswordChangeSerializer(serializers.Serializer):
    current_password = serializers.CharField(trim_whitespace=False, max_length=128)
    new_password = serializers.CharField(trim_whitespace=False, max_length=128)

    def validate_new_password(self, value: str) -> str:
        return _validate_new_password(value, self.context["request"].user)


class PasswordResetRequestSerializer(serializers.Serializer):
    email = serializers.EmailField()


class PasswordResetConfirmSerializer(serializers.Serializer):
    uid = serializers.CharField(max_length=64)
    token = serializers.CharField(max_length=128)
    new_password = serializers.CharField(trim_whitespace=False, max_length=128)

    def validate(self, attrs: dict) -> dict:
        from .services import user_from_reset_uid

        user = user_from_reset_uid(attrs["uid"])
        if user is not None:
            try:
                _validate_new_password(attrs["new_password"], user)
            except serializers.ValidationError as exc:
                raise serializers.ValidationError({"new_password": exc.detail}) from exc
        return attrs
