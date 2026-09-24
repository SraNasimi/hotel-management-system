from django.contrib import admin
from .models import Review


@admin.register(Review)
class ReviewAdmin(admin.ModelAdmin):

    list_display = (
        "guest",
        "room",
        "rating",
        "is_published",
        "created_at",
    )

    list_filter = (
        "rating",
        "is_published",
        "created_at",
    )

    search_fields = (
        "guest__first_name",
        "guest__last_name",
        "comment",
        "room__number",
    )