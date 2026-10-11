from django.db import models
from guests.models import Guest
from rooms.models import Room
from users.models import User
from notifications.models import Notification
from notifications.services import notify_managers_and_reception
from hotel_timeline.utils import create_timeline_event

class GuestRequest(models.Model):

    class RequestType(models.TextChoices):
        SUPPLIES = "SUPPLIES", "Supplies"
        CLEANING = "CLEANING", "Cleaning"
        FOOD = "FOOD", "Food"
        MAINTENANCE = "MAINTENANCE", "Maintenance"
        OTHER = "OTHER", "Other"

    class Priority(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        URGENT = "URGENT", "Urgent"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    guest = models.ForeignKey(
        Guest,
        on_delete=models.CASCADE,
        related_name="requests"
    )

    room = models.ForeignKey(
        Room,
        on_delete=models.CASCADE,
        related_name="guest_requests"
    )

    request_type = models.CharField(
        max_length=20,
        choices=RequestType.choices
    )

    description = models.TextField()

    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.MEDIUM
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    assigned_to = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="guest_requests"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    def __str__(self):
        return f"{self.guest} - {self.request_type}"

    def save(self, *args, **kwargs):
        is_new = self.pk is None

        super().save(*args, **kwargs)

        if is_new and self.priority in [
            self.Priority.HIGH,
            self.Priority.URGENT,
        ]:
            notify_managers_and_reception(
                title="Guest Request Alert",
                message=f"Guest request from {self.guest} in Room {self.room.number}: {self.description}",
                notification_type=Notification.NotificationType.GENERAL,
            )

    def complete_request(self, actor=None):
        from django.utils import timezone
        from django.core.exceptions import ValidationError

        if self.status != self.Status.IN_PROGRESS:
            raise ValidationError(
                "Only in-progress guest requests can be completed."
            )

        self.status = self.Status.COMPLETED
        self.completed_at = timezone.now()
        self.save(update_fields=["status", "completed_at"])

        create_timeline_event(
            title="Guest Request Completed",
            description=(
                f"Guest request '{self.description}' "
                f"for Room {self.room.number} was completed."
            ),
            event_type="GUEST_REQUEST",
            room_number=self.room.number,
            actor=actor,
        )