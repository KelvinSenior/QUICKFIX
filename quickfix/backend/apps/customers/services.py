from apps.accounts.models import User

from .models import CustomerProfile


def create_customer_profile(*, user: User) -> CustomerProfile:
    return CustomerProfile.objects.create(user=user)
