from django.contrib import admin

from .models import ProfessionalService, ProfessionalServicePhoto, Service, ServiceCategory


class ServiceInline(admin.TabularInline):
    model = Service
    extra = 0
    fields = ("name", "slug", "default_duration_minutes", "is_active", "sort_order")
    prepopulated_fields = {"slug": ("name",)}


@admin.register(ServiceCategory)
class ServiceCategoryAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "icon", "is_active", "sort_order")
    list_editable = ("is_active", "sort_order")
    prepopulated_fields = {"slug": ("name",)}
    inlines = [ServiceInline]


@admin.register(Service)
class ServiceAdmin(admin.ModelAdmin):
    list_display = ("name", "category", "default_duration_minutes", "is_active")
    list_filter = ("category", "is_active")
    search_fields = ("name",)
    prepopulated_fields = {"slug": ("name",)}


class PhotoInline(admin.TabularInline):
    model = ProfessionalServicePhoto
    extra = 0


@admin.register(ProfessionalService)
class ProfessionalServiceAdmin(admin.ModelAdmin):
    list_display = ("display_title", "professional", "pricing_model", "price", "is_active")
    list_filter = ("pricing_model", "is_active", "service__category")
    search_fields = ("title", "service__name", "professional__display_name")
    raw_id_fields = ("professional", "service")
    inlines = [PhotoInline]
