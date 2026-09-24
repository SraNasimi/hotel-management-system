from django.contrib import admin
from .models import Guest


@admin.register(Guest)
class GuestAdmin(admin.ModelAdmin):
    list_display = (
        "first_name",
        "last_name",
        "phone",
        "email",
        "nationality",
        "created_at",
    )

    search_fields = (
        "first_name",
        "last_name",
        "phone",
        "national_id",
    )

    list_filter = (
        "nationality",
    )