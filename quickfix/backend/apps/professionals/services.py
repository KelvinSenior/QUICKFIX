import secrets

from django.db import IntegrityError, transaction
from django.utils.text import slugify

from apps.accounts.models import User

from .models import ProfessionalProfile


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
