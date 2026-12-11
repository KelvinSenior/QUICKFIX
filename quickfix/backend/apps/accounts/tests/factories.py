import factory

from apps.accounts.models import Role, User
from apps.customers.models import CustomerProfile
from apps.professionals.models import ProfessionalProfile

DEFAULT_PASSWORD = "Correct-Horse-42"


class UserFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = User
        skip_postgeneration_save = True

    email = factory.Sequence(lambda n: f"user{n}@example.com")
    first_name = factory.Faker("first_name")
    last_name = factory.Faker("last_name")
    role = Role.CUSTOMER

    @factory.post_generation
    def password(self, create, extracted, **kwargs):
        self.set_password(extracted or DEFAULT_PASSWORD)
        if create:
            self.save(update_fields=["password"])


class CustomerFactory(UserFactory):
    role = Role.CUSTOMER
    profile = factory.RelatedFactory(
        "apps.accounts.tests.factories.CustomerProfileFactory", factory_related_name="user"
    )


class CustomerProfileFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = CustomerProfile


class ProfessionalFactory(UserFactory):
    role = Role.PROFESSIONAL
    phone_number = factory.Sequence(lambda n: f"+23324{n:07d}")
    profile = factory.RelatedFactory(
        "apps.accounts.tests.factories.ProfessionalProfileFactory", factory_related_name="user"
    )


class ProfessionalProfileFactory(factory.django.DjangoModelFactory):
    class Meta:
        model = ProfessionalProfile

    display_name = factory.LazyAttribute(lambda o: o.user.full_name)
    slug = factory.Sequence(lambda n: f"pro-{n}")


class AdminFactory(UserFactory):
    role = Role.ADMIN
    is_staff = True
