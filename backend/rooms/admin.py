from django.contrib import admin
from .models import Room


@admin.register(Room)
class RoomAdmin(admin.ModelAdmin):
    list_display = (
        "number",
        "floor",
        "room_type",
        "capacity",
        "price_per_night",
        "status",
        "is_active",
    )

    list_filter = (
        "room_type",
        "status",
        "floor",
        "is_active",
    )

    search_fields = (
        "number",
    )