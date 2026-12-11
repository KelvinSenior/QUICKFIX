"""Write operations for professionals' offerings."""

from django.core.files.base import ContentFile
from django.db import IntegrityError, transaction
from django.db.models import ProtectedError

from apps.core.exceptions import ServiceError
from apps.professionals.models import ProfessionalProfile

from .models import ProfessionalService, ProfessionalServicePhoto, Service

MAX_OFFERINGS = 30
MAX_PHOTOS_PER_OFFERING = 6


@transaction.atomic
def create_offering(
    *, profile: ProfessionalProfile, service: Service, **fields
) -> ProfessionalService:
    ProfessionalProfile.objects.select_for_update().get(pk=profile.pk)
    if profile.offerings.count() >= MAX_OFFERINGS:
        raise ServiceError(f"You can list up to {MAX_OFFERINGS} services.", code="limit_reached")
    try:
        with transaction.atomic():
            return ProfessionalService.objects.create(
                professional=profile, service=service, **fields
            )
    except IntegrityError as exc:
        raise ServiceError(
            "You already offer this service. Edit the existing listing instead.",
            code="duplicate",
            field="service",
        ) from exc


@transaction.atomic
def delete_offering(*, offering: ProfessionalService) -> bool:
    """
    Delete an offering. If bookings already reference it (Phase 5+), it is deactivated
    instead so booking history stays intact. Returns True if it was deleted.
    """
    try:
        with transaction.atomic():
            photos = list(offering.photos.all())
            offering.delete()
    except ProtectedError:
        offering.is_active = False
        offering.save(update_fields=["is_active", "updated_at"])
        return False
    for photo in photos:
        storage, name = photo.image.storage, photo.image.name
        transaction.on_commit(lambda s=storage, n=name: s.delete(n))
    return True


@transaction.atomic
def add_offering_photo(
    *, offering: ProfessionalService, image: ContentFile, caption: str = ""
) -> ProfessionalServicePhoto:
    ProfessionalService.objects.select_for_update().get(pk=offering.pk)
    count = offering.photos.count()
    if count >= MAX_PHOTOS_PER_OFFERING:
        raise ServiceError(
            f"Each service can have up to {MAX_PHOTOS_PER_OFFERING} photos.", code="limit_reached"
        )
    photo = ProfessionalServicePhoto(offering=offering, caption=caption, sort_order=count)
    photo.image.save(image.name, image, save=False)
    photo.save()
    return photo


@transaction.atomic
def delete_offering_photo(*, photo: ProfessionalServicePhoto) -> None:
    storage, name = photo.image.storage, photo.image.name
    photo.delete()
    transaction.on_commit(lambda: storage.delete(name))
