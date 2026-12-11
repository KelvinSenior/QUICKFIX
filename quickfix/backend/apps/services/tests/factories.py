from decimal import Decimal

import factory

from apps.accounts.tests.factories import ProfessionalFactory
from apps.professionals.models import ServiceArea, VerificationStatus
from apps.services.models import PricingModel, ProfessionalService, Service, ServiceCategory


class CategoryFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = ServiceCategory

    name = factory.Sequence(lambda n: f"Category {n}")
    slug = factory.Sequence(lambda n: f"category-{n}")
    icon = "wrench"


class ServiceFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = Service

    category = factory.SubFactory(CategoryFactory)
    name = factory.Sequence(lambda n: f"Service {n}")
    slug = factory.Sequence(lambda n: f"service-{n}")
    default_duration_minutes = 90


class OfferingFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = ProfessionalService

    professional = factory.LazyFunction(lambda: ProfessionalFactory().professional_profile)
    service = factory.SubFactory(ServiceFactory)
    pricing_model = PricingModel.FIXED
    price = Decimal("150.00")
    duration_minutes = 60


class ServiceAreaFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = ServiceArea

    locality = factory.Sequence(lambda n: f"Locality {n}")
    region = "greater_accra"
    radius_km = 10


def approved_professional(**profile_fields):
    """A professional whose profile has been approved, i.e. publicly listed."""
    user = ProfessionalFactory()
    profile = user.professional_profile
    profile.verification_status = VerificationStatus.APPROVED
    for key, value in profile_fields.items():
        setattr(profile, key, value)
    profile.save()
    return profile
