from django.contrib import admin
from .models import TimelineEvent


@admin.register(TimelineEvent)
class TimelineEventAdmin(admin.ModelAdmin):

    list_display = (
        "title",
        "event_type",
        "room_number",
        "created_at",
    )

    list_filter = (
        "event_type",
        "created_at",
    )

    search_fields = (
        "title",
        "description",
        "room_number",
    )

    date_hierarchy = "created_at"