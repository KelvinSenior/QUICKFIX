from django.contrib import admin

from .models import ProfessionalProfile


@admin.register(ProfessionalProfile)
class ProfessionalProfileAdmin(admin.ModelAdmin):
    list_display = ("display_name", "user", "verification_status", "created_at")
    list_filter = ("verification_status",)
    search_fields = ("display_name", "business_name", "user__email")
    raw_id_fields = ("user",)
    # Verification decisions go through the audited admin API (Phase 2), not this form.
    readonly_fields = ("verification_status",)
