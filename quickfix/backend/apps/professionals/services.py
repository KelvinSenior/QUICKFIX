import secrets

from django.core.files.base import ContentFile
from django.db import IntegrityError, transaction
from django.utils.text import slugify

from apps.accounts.models import User
from apps.core.exceptions import ServiceError

from .models import ProfessionalProfile, ServiceArea
from .tasks import geocode_service_area

MAX_SERVICE_AREAS = 10


def _candidate_slug(name: str) -> str:
    base = slugify(name)[:120] or "pro"
    return f"{base}-{secrets.token_hex(3)}"


def create_professional_profile(*, user: User, business_name: str = "") -> ProfessionalProfile:
    display_name = business_name.strip() or user.full_name
    for _ in range(5):
        try:
            with transaction.atomic():
                return ProfessionalProfile.objects.create(
                    user=user,
                    display_name=display_name,
                    business_name=business_name.strip(),
                    slug=_candidate_slug(display_name),
                )
        except IntegrityError:
            # A random-suffix collision is very unlikely; retry with a new suffix.
            continue
    raise RuntimeError("Could not allocate a unique professional profile slug.")


def _delete_file_after_commit(field_file) -> None:
    """Remove a replaced file only once the database change is committed."""
    if not field_file:
        return
    storage, name = field_file.storage, field_file.name
    transaction.on_commit(lambda: storage.delete(name))


@transaction.atomic
def set_profile_photo(*, profile: ProfessionalProfile, image: ContentFile) -> ProfessionalProfile:
    _delete_file_after_commit(profile.photo)  # captures the old name before it changes
    profile.photo.save(image.name, image, save=False)
    profile.save(update_fields=["photo", "updated_at"])
    return profile


@transaction.atomic
def remove_profile_photo(*, profile: ProfessionalProfile) -> ProfessionalProfile:
    if profile.photo:
        _delete_file_after_commit(profile.photo)
        profile.photo = ""
        profile.save(update_fields=["photo", "updated_at"])
    return profile


@transaction.atomic
def add_service_area(*, profile: ProfessionalProfile, **fields) -> ServiceArea:
    # Lock the profile so two simultaneous requests can't both pass the limit check.
    ProfessionalProfile.objects.select_for_update().get(pk=profile.pk)
    if profile.service_areas.count() >= MAX_SERVICE_AREAS:
        raise ServiceError(
            f"You can list up to {MAX_SERVICE_AREAS} service areas.", code="limit_reached"
        )
    try:
        with transaction.atomic():
            area = ServiceArea.objects.create(professional=profile, **fields)
    except IntegrityError as exc:
        raise ServiceError(
            "You already cover this area.", code="duplicate", field="locality"
        ) from exc
    _geocode_later(area)
    return area


@transaction.atomic
def update_service_area(*, area: ServiceArea, **fields) -> ServiceArea:
    renamed = any(
        key in fields and fields[key] != getattr(area, key) for key in ("locality", "region")
    )
    if renamed and "latitude" not in fields:
        # Old coordinates belong to the old place; look the new one up.
        fields.update(latitude=None, longitude=None)
    for key, value in fields.items():
        setattr(area, key, value)
    try:
        with transaction.atomic():
            area.save()
    except IntegrityError as exc:
        raise ServiceError(
            "You already cover this area.", code="duplicate", field="locality"
        ) from exc
    _geocode_later(area)
    return area


def _geocode_later(area: ServiceArea) -> None:
    if area.latitude is None:
        area_id = str(area.pk)
        transaction.on_commit(lambda: geocode_service_area.delay(area_id))
