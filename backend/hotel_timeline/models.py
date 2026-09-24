from django.db import models


class TimelineEvent(models.Model):

    class EventType(models.TextChoices):
        CHECK_IN = "CHECK_IN", "Check-in"
        CHECK_OUT = "CHECK_OUT", "Check-out"
        HOUSEKEEPING = "HOUSEKEEPING", "Housekeeping"
        MAINTENANCE = "MAINTENANCE", "Maintenance"
        GUEST_REQUEST = "GUEST_REQUEST", "Guest Request"
        INVENTORY = "INVENTORY", "Inventory"
        PURCHASE = "PURCHASE", "Purchase"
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

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return self.title