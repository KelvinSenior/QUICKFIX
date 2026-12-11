"""
Account business logic. Views call these functions; they never touch tokens or
passwords directly.
"""

from django.contrib.auth.tokens import default_token_generator
from django.db import IntegrityError, transaction
from django.utils.encoding import force_str
from django.utils.http import urlsafe_base64_decode
from rest_framework_simplejwt.token_blacklist.models import BlacklistedToken, OutstandingToken
from rest_framework_simplejwt.tokens import RefreshToken

from apps.core.exceptions import ConflictError, ServiceError
from apps.customers.services import create_customer_profile
from apps.professionals.services import create_professional_profile

from .models import Role, User
from .tasks import send_password_reset_email


def _create_user(*, role: str, **fields) -> User:
    try:
        with transaction.atomic():
            return User.objects.create_user(role=role, **fields)
    except IntegrityError as exc:
        # Serializers check uniqueness first; this covers two simultaneous sign-ups.
        raise ConflictError(
            "An account with this email or phone number already exists.", code="account_exists"
        ) from exc


@transaction.atomic
def register_customer(
    *, email: str, password: str, first_name: str, last_name: str, phone_number: str | None = None
) -> User:
    user = _create_user(
        role=Role.CUSTOMER,
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
        phone_number=phone_number,
    )
    create_customer_profile(user=user)
    return user


@transaction.atomic
def register_professional(
    *,
    email: str,
    password: str,
    first_name: str,
    last_name: str,
    phone_number: str,
    business_name: str = "",
) -> User:
    user = _create_user(
        role=Role.PROFESSIONAL,
        email=email,
        password=password,
        first_name=first_name,
        last_name=last_name,
        phone_number=phone_number,
    )
    create_professional_profile(user=user, business_name=business_name)
    return user


# ----------------------------------------------------------------------- tokens
def issue_tokens(user: User) -> tuple[str, str]:
    """Return (access, refresh). The refresh token is recorded so it can be revoked."""
    refresh = RefreshToken.for_user(user)
    refresh["role"] = user.role
    return str(refresh.access_token), str(refresh)


def revoke_all_refresh_tokens(user: User) -> None:
    """Sign the user out everywhere (used after password changes and resets)."""
    outstanding = OutstandingToken.objects.filter(user=user, blacklistedtoken__isnull=True)
    BlacklistedToken.objects.bulk_create(
        [BlacklistedToken(token=token) for token in outstanding], ignore_conflicts=True
    )


# -------------------------------------------------------------------- passwords
@transaction.atomic
def change_password(*, user: User, current_password: str, new_password: str) -> None:
    if not user.check_password(current_password):
        raise ServiceError(
            "Your current password is incorrect.", code="invalid_password", field="current_password"
        )
    user.set_password(new_password)
    user.save(update_fields=["password"])
    revoke_all_refresh_tokens(user)


def request_password_reset(*, email: str) -> None:
    """Always succeeds from the caller's view, so it cannot reveal which emails exist."""
    user = User.objects.filter(email=email.strip().lower(), is_active=True).first()
    if user is not None and user.has_usable_password():
        user_id = str(user.pk)
        transaction.on_commit(lambda: send_password_reset_email.delay(user_id))


INVALID_RESET_LINK = "This password reset link is invalid or has expired. Request a new one."


def user_from_reset_uid(uid: str) -> User | None:
    try:
        pk = force_str(urlsafe_base64_decode(uid))
        return User.objects.get(pk=pk, is_active=True)
    except (ValueError, TypeError, OverflowError, User.DoesNotExist):
        return None


@transaction.atomic
def reset_password(*, uid: str, token: str, new_password: str) -> User:
    user = user_from_reset_uid(uid)
    if user is None or not default_token_generator.check_token(user, token):
        raise ServiceError(INVALID_RESET_LINK, code="invalid_reset_link")
    user.set_password(new_password)
    user.save(update_fields=["password"])
    revoke_all_refresh_tokens(user)
    return user
