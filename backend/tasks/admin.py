from django.contrib import admin
from .models import Task


@admin.register(Task)
class TaskAdmin(admin.ModelAdmin):

    list_display = (
        "title",
        "assigned_to",
        "created_by",
        "priority",
        "status",
        "due_date",
        "completed_at",
        "created_at",
    )

    list_filter = (
        "priority",
        "status",
        "due_date",
        "created_at",
    )

    search_fields = (
        "title",
        "description",
        "assigned_to__username",
        "created_by__username",
    )

    actions = [
        "mark_in_progress",
        "complete_selected_tasks",
        "cancel_selected_tasks",
    ]

    @admin.action(description="Mark selected tasks as In Progress")
    def mark_in_progress(self, request, queryset):
        queryset.update(
            status=Task.Status.IN_PROGRESS
        )

    @admin.action(description="Complete selected tasks")
    def complete_selected_tasks(self, request, queryset):
        for task in queryset:
            task.complete_task()

    @admin.action(description="Cancel selected tasks")
    def cancel_selected_tasks(self, request, queryset):
        queryset.update(
            status=Task.Status.CANCELLED
        )