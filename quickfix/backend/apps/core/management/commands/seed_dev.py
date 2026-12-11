"""
Seed realistic development data. Refuses to run unless DEBUG is on.

    python manage.py seed_dev

Each phase extends this command with its own data (categories, services, slots...).
"""

from django.conf import settings
from django.core.management.base import BaseCommand, CommandError
from django.db import transaction

from apps.accounts import services as account_services
from apps.accounts.models import Role, User

SEED_PASSWORD_ENV = "SEED_PASSWORD"  # noqa: S105 - the variable's name, not a password

CUSTOMERS = [
    ("ama.owusu@example.com", "Ama", "Owusu", "+233241000001"),
    ("kwame.mensah@example.com", "Kwame", "Mensah", "+233201000002"),
    ("efua.asante@example.com", "Efua", "Asante", None),
]

PROFESSIONALS = [
    ("kofi.djan@example.com", "Kofi", "Djan", "+233244000101", "Djan Electricals"),
    ("yaw.boateng@example.com", "Yaw", "Boateng", "+233244000102", "Boateng Plumbing Works"),
    ("akosua.adjei@example.com", "Akosua", "Adjei", "+233244000103", ""),
]


class Command(BaseCommand):
    help = "Create development accounts (admin, customers, professionals)."

    def add_arguments(self, parser):
        parser.add_argument("--password", help=f"Password for all seeded accounts "
                                               f"(default: ${SEED_PASSWORD_ENV} or Quickfix!2026).")

    @transaction.atomic
    def handle(self, *args, **options):
        if not settings.DEBUG:
            raise CommandError("seed_dev only runs with DEBUG=True.")

        import os

        password = options["password"] or os.environ.get(SEED_PASSWORD_ENV) or "Quickfix!2026"

        created = 0
        if not User.objects.filter(email="admin@quickfix.dev").exists():
            User.objects.create_superuser(
                email="admin@quickfix.dev", password=password, first_name="Quickfix",
                last_name="Admin",
            )
            created += 1

        for email, first, last, phone in CUSTOMERS:
            if not User.objects.filter(email=email).exists():
                account_services.register_customer(
                    email=email, password=password, first_name=first, last_name=last,
                    phone_number=phone,
                )
                created += 1

        for email, first, last, phone, business in PROFESSIONALS:
            if not User.objects.filter(email=email).exists():
                account_services.register_professional(
                    email=email, password=password, first_name=first, last_name=last,
                    phone_number=phone, business_name=business,
                )
                created += 1

        total = User.objects.count()
        self.stdout.write(self.style.SUCCESS(
            f"Seed complete: {created} accounts created, {total} in total. "
            f"Roles: {', '.join(Role.values)}. Sign in with any seeded email."
        ))
