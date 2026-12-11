from django.conf import settings
from django.db import models

from apps.core.models import BaseModel


class CustomerProfile(BaseModel):
    """Customer-specific data. Saved addresses and favourites arrive in later phases."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="customer_profile"
    )
    marketing_opt_in = models.BooleanField(default=False)

    def __str__(self) -> str:
        return f"Customer {self.user.email}"
