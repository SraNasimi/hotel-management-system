from django.db import models
from django.utils import timezone

from rooms.models import Room
from users.models import User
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

    def save(self, *args, actor=None, **kwargs):
        is_new = self.pk is None
        old_status = None

        if not is_new:
            old_status = HousekeepingTask.objects.get(
                pk=self.pk
            ).status

        super().save(*args, **kwargs)

        if is_new and self.status == self.Status.PENDING:
            from notifications.models import Notification
            from notifications.services import notify_housekeeping

            notify_housekeeping(
                title="New Housekeeping Task",
                message=f"Room {self.room.number} needs cleaning.",
                notification_type=Notification.NotificationType.HOUSEKEEPING,
            )

        if (
            old_status == self.Status.PENDING
            and self.status == self.Status.IN_PROGRESS
        ):
            create_timeline_event(
                title="Housekeeping Started",
                description=(
                    f"Housekeeping task for Room {self.room.number} "
                    f"was started."
                ),
                event_type="HOUSEKEEPING",
                room_number=self.room.number,
                actor=actor,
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
            ],
        ).exists()

        if active_maintenance:
            self.room.status = Room.RoomStatus.MAINTENANCE
        else:
            self.room.status = Room.RoomStatus.AVAILABLE

        self.room.save()
        self.save(actor=actor)

        create_timeline_event(
            title="Housekeeping Completed",
            description=(
                f"Room {self.room.number} housekeeping task "
                f"was completed."
            ),
            event_type="HOUSEKEEPING",
            room_number=self.room.number,
            actor=actor,
        )


class HousekeepingChecklistItem(models.Model):

    task = models.ForeignKey(
        HousekeepingTask,
        on_delete=models.CASCADE,
        related_name="checklist_items"
    )

    title = models.CharField(
        max_length=200
    )

    is_completed = models.BooleanField(
        default=False
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    completed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="completed_housekeeping_items"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return f"Room {self.task.room.number} - {self.title}"
        
    def mark_completed(self, user=None):
        self.is_completed = True
        self.completed_at = timezone.now()
        self.completed_by = user
        self.save(
            update_fields=[
                "is_completed",
                "completed_at",
                "completed_by",
            ]
        )