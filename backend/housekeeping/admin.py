from django.contrib import admin

from .models import HousekeepingTask, HousekeepingChecklistItem


class HousekeepingChecklistItemInline(admin.TabularInline):
    model = HousekeepingChecklistItem
    extra = 1
    readonly_fields = (
        "completed_at",
        "completed_by",
        "created_at",
    )


@admin.register(HousekeepingTask)
class HousekeepingTaskAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "room",
        "assigned_to",
        "status",
        "created_at",
        "completed_at",
    )

    list_filter = (
        "status",
    )

    search_fields = (
        "room__number",
        "assigned_to__username",
        "assigned_to__first_name",
        "assigned_to__last_name",
    )

    readonly_fields = (
        "created_at",
        "completed_at",
    )

    inlines = [
        HousekeepingChecklistItemInline,
    ]


@admin.register(HousekeepingChecklistItem)
class HousekeepingChecklistItemAdmin(admin.ModelAdmin):
    list_display = (
        "id",
        "task",
        "title",
        "is_completed",
        "completed_by",
        "completed_at",
    )

    list_filter = (
        "is_completed",
    )

    search_fields = (
        "title",
        "taskroomnumber",
    )

    readonly_fields = (
        "completed_at",
        "completed_by",
        "created_at",
    )