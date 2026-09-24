from django.contrib import admin
from .models import Expense


@admin.register(Expense)
class ExpenseAdmin(admin.ModelAdmin):

    list_display = (
        "title",
        "category",
        "amount",
        "payment_method",
        "expense_date",
        "recorded_by",
        "created_at",
    )

    list_filter = (
        "category",
        "payment_method",
        "expense_date",
        "created_at",
    )

    search_fields = (
        "title",
        "description",
        "recorded_by__username",
    )

    date_hierarchy = "expense_date"