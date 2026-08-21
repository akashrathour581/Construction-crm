from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as DjangoUserAdmin

from .models import User


@admin.register(User)
class UserAdmin(DjangoUserAdmin):
    ordering = ("first_name", "last_name")
    list_display = ("email", "full_name", "role", "status", "is_active", "last_login_at")
    list_filter = ("role", "status", "is_active", "is_staff")
    search_fields = ("email", "first_name", "last_name", "job_title")
    readonly_fields = ("date_joined", "last_login", "last_login_at")

    fieldsets = (
        (None, {"fields": ("email", "password")}),
        ("Profile", {"fields": ("first_name", "last_name", "phone", "job_title", "avatar_url")}),
        ("Access", {"fields": ("role", "status", "is_active", "is_staff", "is_superuser")}),
        ("Groups & permissions", {"fields": ("groups", "user_permissions"), "classes": ("collapse",)}),
        ("Dates", {"fields": ("date_joined", "last_login", "last_login_at")}),
    )
    add_fieldsets = (
        (
            None,
            {
                "classes": ("wide",),
                "fields": ("email", "first_name", "last_name", "role", "password1", "password2"),
            },
        ),
    )
