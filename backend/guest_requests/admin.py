from django.contrib import admin
from .models import GuestRequest


@admin.register(GuestRequest)
class GuestRequestAdmin(admin.ModelAdmin):

    list_display = (
        "guest",
        "room",
        "request_type",
        "priority",
        "status",
        "assigned_to",
        "created_at",
        "completed_at",
    )

    list_filter = (
        "request_type",
        "priority",
        "status",
        "created_at",
    )

    search_fields = (
        "guest__first_name",
        "guest__last_name",
        "room__number",
        "description",
        "assigned_to__username",
    )

    actions = [
        "mark_in_progress",
        "complete_selected_requests",
        "cancel_selected_requests",
    ]

    @admin.action(description="Mark selected requests as In Progress")
    def mark_in_progress(self, request, queryset):
        queryset.update(
            status=GuestRequest.Status.IN_PROGRESS
        )

    @admin.action(description="Complete selected requests")
    def complete_selected_requests(self, request, queryset):
        for guest_request in queryset:
            guest_request.complete_request()

    @admin.action(description="Cancel selected requests")
    def cancel_selected_requests(self, request, queryset):
        queryset.update(
            status=GuestRequest.Status.CANCELLED
        )