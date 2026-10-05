from django.db import models
from rooms.models import Room
from users.models import User
from django.utils import timezone
from hotel_timeline.utils import create_timeline_event

class HousekeepingTask(models.Model):

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        COMPLETED = "COMPLETED", "Completed"

    room = models.ForeignKey(
        Room,
        on_delete=models.CASCADE,
        related_name="housekeeping_tasks"
    )

    assigned_to = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="housekeeping_tasks"
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    def __str__(self):
        return f"Room {self.room.number} - {self.status}"

    def save(self, *args, **kwargs):
        is_new = self.pk is None
        super().save(*args, **kwargs)

        if is_new and self.status == self.Status.PENDING:
            from notifications.models import Notification
            from notifications.services import notify_housekeeping

            notify_housekeeping(
                title="New Housekeeping Task",
                message=f"Room {self.room.number} needs cleaning.",
                notification_type=Notification.NotificationType.HOUSEKEEPING,
            )


    def complete_task(self, actor=None):
        self.status = self.Status.COMPLETED
        self.completed_at = timezone.now()

        from maintenance.models import MaintenanceTicket

        active_maintenance = MaintenanceTicket.objects.filter(
            room=self.room,
            status__in=[
                MaintenanceTicket.Status.OPEN,
                MaintenanceTicket.Status.IN_PROGRESS,
                MaintenanceTicket.Status.RESOLVED,
            ],
        ).exists()

        if active_maintenance:
            self.room.status = Room.RoomStatus.MAINTENANCE
        else:
            self.room.status = Room.RoomStatus.AVAILABLE

        self.room.save()
        self.save()

        create_timeline_event(
            title="Housekeeping Completed",
            description=f"Room {self.room.number} housekeeping task was completed.",
            event_type="HOUSEKEEPING",
            room_number=self.room.number,
            actor=actor,
        )