from django.contrib import admin
from .models import Reservation


@admin.register(Reservation)
class ReservationAdmin(admin.ModelAdmin):
    list_display = (
        "guest",
        "room",
        "check_in",
        "check_out",
        "number_of_guests",
        "total_amount",
        "status",
    )

    readonly_fields = (
    "total_amount",
    )

    list_filter = (
        "status",
        "check_in",
        "check_out",
    )

    search_fields = (
        "guest__first_name",
        "guest__last_name",
        "guest__phone",
        "room__number",
    )

    actions = [
        "check_in_selected",
        "check_out_selected",
    ]

    @admin.action(description="Check-in selected reservations")
    def check_in_selected(self, request, queryset):
        for reservation in queryset:
            reservation.check_in_guest()

    @admin.action(description="Check-out selected reservations")
    def check_out_selected(self, request, queryset):
        for reservation in queryset:
            reservation.check_out_guest()