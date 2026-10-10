from django.contrib import admin

from .models import Food, FoodItem, FoodStock, FoodStockMovement


@admin.register(Food)
class FoodAdmin(admin.ModelAdmin):
    list_display = (
        "name",
        "category",
        "unit",
    )
    list_filter = (
        "category",
        "unit",
    )
    search_fields = (
        "name",
        "category",
    )


@admin.register(FoodItem)
class FoodItemAdmin(admin.ModelAdmin):
    list_display = (
        "food",
        "minimum_quantity",
        "created_at",
    )
    list_filter = (
        "food__category",
        "food__unit",
    )
    search_fields = (
        "food__name",
        "food__category",
    )


@admin.register(FoodStock)
class FoodStockAdmin(admin.ModelAdmin):
    list_display = (
        "item",
        "quantity",
        "expiration_date",
        "created_at",
    )
    list_filter = (
        "expiration_date",
        "item__food__category",
        "item__food__unit",
    )
    search_fields = (
        "item__food__name",
        "description",
    )


@admin.register(FoodStockMovement)
class FoodStockMovementAdmin(admin.ModelAdmin):
    list_display = (
        "stock",
        "movement_type",
        "quantity",
        "created_at",
    )
    list_filter = (
        "movement_type",
        "created_at",
    )
    search_fields = (
        "stock__item__food__name",
        "description",
    )