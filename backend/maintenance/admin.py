from django.contrib import admin
from .models import MaintenanceTicket


@admin.register(MaintenanceTicket)
class MaintenanceTicketAdmin(admin.ModelAdmin):

    list_display = (
        "room",
        "title",
        "priority",
        "status",
        "assigned_to",
        "created_at",
        "resolved_at",
    )

    list_filter = (
        "priority",
        "status",
        "created_at",
    )

    search_fields = (
        "room__number",
        "title",
        "description",
        "assigned_to__username",
    )

    actions = [
        "mark_in_progress",
        "mark_resolved",
        "mark_closed",
    ]

    @admin.action(description="Mark selected tickets as In Progress")
    def mark_in_progress(self, request, queryset):
        queryset.update(
            status=MaintenanceTicket.Status.IN_PROGRESS
        )

    @admin.action(description="Mark selected tickets as Resolved")
    def mark_resolved(self, request, queryset):
        queryset.update(
            status=MaintenanceTicket.Status.RESOLVED
        )

    @admin.action(description="Mark selected tickets as Closed")
    def mark_closed(self, request, queryset):
        queryset.update(
            status=MaintenanceTicket.Status.CLOSED
        )