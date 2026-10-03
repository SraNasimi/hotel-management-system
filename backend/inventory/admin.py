from django.contrib import admin
from .models import InventoryItem, StockMovement


@admin.register(InventoryItem)
class InventoryItemAdmin(admin.ModelAdmin):

    list_display = (
        "name",
        "category",
        "quantity",
        "minimum_quantity",
        "unit",
        "unit_price",
        "is_low_stock",
        "updated_at",
    )

    list_filter = (
        "category",
        "unit",
    )

    search_fields = (
        "name",
        "category",
    )

@admin.register(StockMovement)
class StockMovementAdmin(admin.ModelAdmin):

    list_display = (
        "item",
        "movement_type",
        "quantity",
        "created_at",
    )

    list_filter = (
        "movement_type",
        "created_at",
    )

    search_fields = (
        "item__name",
        "description",
    )

    def save_model(self, request, obj, form, change):
        obj.full_clean()
        super().save_model(request, obj, form, change)

        if not change:
            obj.apply_movement(actor=request.user)