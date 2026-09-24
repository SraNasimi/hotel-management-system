from django.contrib import admin
from .models import Employee


@admin.register(Employee)
class EmployeeAdmin(admin.ModelAdmin):

    list_display = (
        "user",
        "department",
        "position",
        "phone",
        "hire_date",
        "salary",
        "is_active",
    )

    list_filter = (
        "department",
        "position",
        "is_active",
        "hire_date",
    )

    search_fields = (
        "user__username",
        "user__first_name",
        "user__last_name",
        "phone",
        "national_id",
    )