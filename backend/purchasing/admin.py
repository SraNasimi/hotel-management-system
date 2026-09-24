from django.contrib import admin
from .models import PurchaseRequest


@admin.register(PurchaseRequest)
class PurchaseRequestAdmin(admin.ModelAdmin):

    list_display = (
        "item",
        "quantity",
        "requested_by",
        "priority",
        "status",
        "created_at",
        "approved_at",
        "completed_at",
    )

    list_filter = (
        "priority",
        "status",
        "created_at",
    )

    search_fields = (
        "item__name",
        "requested_by__username",
        "reason",
    )

    actions = [
        "approve_selected_requests",
        "reject_selected_requests",
        "complete_selected_requests"
    ]

    @admin.action(description="Approve selected purchase requests")
    def approve_selected_requests(self, request, queryset):
        for purchase_request in queryset:
            purchase_request.approve_request()

    @admin.action(description="Reject selected purchase requests")
    def reject_selected_requests(self, request, queryset):
        queryset.update(
            status=PurchaseRequest.Status.REJECTED
        )

    @admin.action(description="Complete selected purchase requests")
    def complete_selected_requests(self, request, queryset):
        for purchase_request in queryset:
            purchase_request.complete_purchase()