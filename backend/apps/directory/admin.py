from django.contrib import admin

from .models import Company, Contact, Trade


class ContactInline(admin.TabularInline):
    model = Contact
    extra = 0
    fields = ("first_name", "last_name", "job_title", "email", "phone", "is_primary", "is_active")
    show_change_link = True


@admin.register(Company)
class CompanyAdmin(admin.ModelAdmin):
    list_display = ("name", "company_type", "relationship", "city", "state", "is_active", "is_archived")
    list_filter = ("company_type", "relationship", "is_active", "is_archived", "prequalified")
    search_fields = ("name", "email", "phone", "city")
    filter_horizontal = ("trades",)
    inlines = [ContactInline]
    readonly_fields = ("created_at", "updated_at", "created_by", "updated_by", "last_interaction_at")


@admin.register(Contact)
class ContactAdmin(admin.ModelAdmin):
    list_display = ("full_name", "company", "job_title", "email", "phone", "is_primary", "is_active")
    list_filter = ("is_primary", "is_active", "is_archived", "company__company_type")
    search_fields = ("first_name", "last_name", "email", "company__name")
    readonly_fields = ("created_at", "updated_at", "created_by", "updated_by", "last_interaction_at")


@admin.register(Trade)
class TradeAdmin(admin.ModelAdmin):
    list_display = ("name", "slug", "sort_order", "is_active")
    list_editable = ("sort_order", "is_active")
    prepopulated_fields = {"slug": ("name",)}
