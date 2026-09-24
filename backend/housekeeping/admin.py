from django.contrib import admin
from .models import HousekeepingTask


@admin.register(HousekeepingTask)
class HousekeepingTaskAdmin(admin.ModelAdmin):
    list_display = (
        "room",
        "assigned_to",
        "status",
        "created_at",
        "completed_at",
    )

    list_filter = (
        "status",
        "created_at",
    )

    search_fields = (
        "room__number",
        "assigned_to__username",
    )

    actions = [
        "complete_selected_tasks",
    ]

    @admin.action(description="Complete selected housekeeping tasks")
    def complete_selected_tasks(self, request, queryset):
        for task in queryset:
            task.complete_task()