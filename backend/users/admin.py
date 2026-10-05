from django.contrib import admin
from django.contrib.auth.admin import UserAdmin
from .models import User, MaintenanceSkill


@admin.register(User)
class CustomUserAdmin(UserAdmin):

    fieldsets = UserAdmin.fieldsets + (
        ("Hotel Role", {
            "fields": ("role",),
        }),
    )

    list_display = (
        "username",
        "email",
        "first_name",
        "last_name",
        "role",
        "is_staff",
        "is_active",
    )

    list_filter = (
        "role",
        "is_staff",
        "is_active",
    )


@admin.register(MaintenanceSkill)
class MaintenanceSkillAdmin(admin.ModelAdmin):
    list_display = ("name", "description")
    search_fields = ("name",)