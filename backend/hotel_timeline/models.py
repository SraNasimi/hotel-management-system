from django.db import models
from users.models import User


class TimelineEvent(models.Model):

    class EventType(models.TextChoices):
        RESERVATION = "RESERVATION", "Reservation"
        CHECK_IN = "CHECK_IN", "Check-in"
        CHECK_OUT = "CHECK_OUT", "Check-out"
        HOUSEKEEPING = "HOUSEKEEPING", "Housekeeping"
        MAINTENANCE = "MAINTENANCE", "Maintenance"
        GUEST_REQUEST = "GUEST_REQUEST", "Guest Request"
        INVENTORY = "INVENTORY", "Inventory"
        PURCHASE = "PURCHASE", "Purchase"
        TASK = "TASK", "Task"
        REVIEW = "REVIEW", "Review"
        EXPENSE = "EXPENSE", "Expense"
        EMPLOYEE = "EMPLOYEE", "Employee"
        FOOD_EXPIRY = "FOOD_EXPIRY", "Food Expiry"
        GENERAL = "GENERAL", "General"

    title = models.CharField(
        max_length=200
    )

    description = models.TextField(
        blank=True
    )

    event_type = models.CharField(
        max_length=30,
        choices=EventType.choices,
        default=EventType.GENERAL
    )

    room_number = models.CharField(
        max_length=20,
        blank=True
    )

    actor = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="timeline_events"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return self.title