from django.contrib import admin
from django.contrib.auth.admin import UserAdmin

from .models import User, MaintenanceSkill


@admin.register(User)
class CustomUserAdmin(UserAdmin):

    fieldsets = UserAdmin.fieldsets + (
        ("Hotel Role", {"fields": ("role",)}),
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

    # حذف حساب کاربری متصل به پروفایل کارمند ممنوع است.
    def has_delete_permission(self, request, obj=None):
        if obj is not None and hasattr(obj, "employee_profile"):
            return False

        return super().has_delete_permission(request, obj)

    # حذف گروهی کاربران غیرفعال است تا حساب کارمند اشتباهاً حذف نشود.
    def get_actions(self, request):
        actions = super().get_actions(request)
        actions.pop("delete_selected", None)
        return actions


@admin.register(MaintenanceSkill)
class MaintenanceSkillAdmin(admin.ModelAdmin):

    list_display = ("name", "description")
    search_fields = ("name",)