from django.contrib import admin

# Register your models here.
from django.contrib import admin
from .models import FoodItem


@admin.register(FoodItem)
class FoodItemAdmin(admin.ModelAdmin):

    list_display = (
        "name",
        "category",
        "quantity",
        "unit",
        "expiration_date",
        "created_at",
    )

    list_filter = (
        "category",
        "unit",
        "expiration_date",
    )

    search_fields = (
        "name",
        "category",
    )