from django.contrib import admin

from .models import ProfessionalProfile, ProfessionalVerification, ServiceArea, VerificationDocument


class ServiceAreaInline(admin.TabularInline):
    model = ServiceArea
    extra = 0


@admin.register(ProfessionalProfile)
class ProfessionalProfileAdmin(admin.ModelAdmin):
    list_display = ("display_name", "user", "verification_status", "base_region", "created_at")
    list_filter = ("verification_status", "base_region", "is_accepting_bookings")
    search_fields = ("display_name", "business_name", "user__email")
    raw_id_fields = ("user",)
    inlines = [ServiceAreaInline]
    # Verification decisions go through the audited admin API, never this form.
    readonly_fields = ("verification_status", "verified_at", "rating_average", "rating_count",
                       "completed_jobs_count")


class VerificationDocumentInline(admin.TabularInline):
    model = VerificationDocument
    extra = 0
    fields = ("kind", "content_type", "created_at")
    readonly_fields = fields
    can_delete = False


@admin.register(ProfessionalVerification)
class ProfessionalVerificationAdmin(admin.ModelAdmin):
    """Read-only history. Approve or reject from the Quickfix admin area (audited)."""

    list_display = ("professional", "status", "id_type", "created_at", "reviewed_by")
    list_filter = ("status", "id_type")
    search_fields = ("professional__display_name", "professional__user__email")
    inlines = [VerificationDocumentInline]
    exclude = ("id_number",)

    def has_add_permission(self, request) -> bool:
        return False

    def has_change_permission(self, request, obj=None) -> bool:
        return False

    def has_delete_permission(self, request, obj=None) -> bool:
        return False
