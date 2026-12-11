from rest_framework.permissions import BasePermission

from apps.accounts.models import Role


class _HasRole(BasePermission):
    role: str = ""

    def has_permission(self, request, view) -> bool:
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and user.role == self.role)


class IsCustomer(_HasRole):
    role = Role.CUSTOMER
    message = "This action is only available to customers."


class IsProfessional(_HasRole):
    role = Role.PROFESSIONAL
    message = "This action is only available to service professionals."


class IsPlatformAdmin(_HasRole):
    role = Role.ADMIN
    message = "This action is only available to Quickfix administrators."
