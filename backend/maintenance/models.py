from django.db import models
from django.utils import timezone

from rooms.models import Room
from users.models import User, MaintenanceSkill
from assets.models import Asset
from hotel_timeline.models import TimelineEvent
from hotel_timeline.utils import create_timeline_event


class MaintenanceTicket(models.Model):

    class Priority(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        URGENT = "URGENT", "Urgent"

    class Status(models.TextChoices):
        OPEN = "OPEN", "Open"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        RESOLVED = "RESOLVED", "Resolved"
        CLOSED = "CLOSED", "Closed"

    room = models.ForeignKey(
        Room,
        on_delete=models.CASCADE,
        related_name="maintenance_tickets"
    )

    asset = models.ForeignKey(
        Asset,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="maintenance_tickets"
    )

    skill = models.ForeignKey(
        MaintenanceSkill,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="maintenance_tickets"
    )

    reported_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reported_maintenance_tickets"
    )

    assigned_to = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_maintenance_tickets"
    )

    title = models.CharField(max_length=200)

    description = models.TextField()

    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.MEDIUM
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.OPEN
    )

    created_at = models.DateTimeField(auto_now_add=True)

    resolved_at = models.DateTimeField(
        null=True,
        blank=True
    )

    def str(self):
        return f"Room {self.room.number} - {self.title}"

    def save(self, *args, actor=None, **kwargs):
        is_new = self.pk is None
        old_status = None

        if not is_new:
            old_status = MaintenanceTicket.objects.get(
                pk=self.pk
            ).status

        # Set resolved time
        if (
            old_status != self.Status.RESOLVED
            and self.status == self.Status.RESOLVED
        ):
            self.resolved_at = timezone.now()

        super().save(*args, **kwargs)

        # High/Urgent maintenance notification
        if is_new and self.priority in [
            self.Priority.HIGH,
            self.Priority.URGENT,
        ]:
            from notifications.models import Notification
            from notifications.services import notify_managers

            notify_managers(
                title="Maintenance Alert",
                message=f"Room {self.room.number}: {self.title}",
                notification_type=Notification.NotificationType.MAINTENANCE,
            )

        # Maintenance started
        if (
            old_status == self.Status.OPEN
            and self.status == self.Status.IN_PROGRESS
        ):
            create_timeline_event(
                title="Maintenance Started",
                description=(
                    f"Maintenance ticket '{self.title}' "
                    f"for Room {self.room.number} was started."
                ),
                event_type=TimelineEvent.EventType.MAINTENANCE,
                room_number=self.room.number,
                actor=actor,
            )

        # Maintenance resolved
        if (
            old_status == self.Status.IN_PROGRESS
            and self.status == self.Status.RESOLVED
        ):create_timeline_event(
                title="Maintenance Resolved",
                description=(
                    f"Maintenance ticket '{self.title}' "
                    f"for Room {self.room.number} was resolved."
                ),
                event_type=TimelineEvent.EventType.MAINTENANCE,
                room_number=self.room.number,
                actor=actor,
            )

        # Maintenance closed
        if (
            old_status == self.Status.RESOLVED
            and self.status == self.Status.CLOSED
        ):
            create_timeline_event(
                title="Maintenance Closed",
                description=(
                    f"Maintenance ticket '{self.title}' "
                    f"for Room {self.room.number} was closed."
                ),
                event_type=TimelineEvent.EventType.MAINTENANCE,
                room_number=self.room.number,
                actor=actor,
            )

        # Room status while maintenance is active
        if self.status in [
            self.Status.OPEN,
            self.Status.IN_PROGRESS,
        ]:
            self.room.status = Room.RoomStatus.MAINTENANCE
            self.room.save()

        # Room status after maintenance
        elif self.status in [
            self.Status.RESOLVED,
            self.Status.CLOSED,
        ]:
            other_open_tickets = MaintenanceTicket.objects.filter(
                room=self.room,
                status__in=[
                    self.Status.OPEN,
                    self.Status.IN_PROGRESS,
                ]
            ).exclude(pk=self.pk)

            if not other_open_tickets.exists():
                from housekeeping.models import HousekeepingTask

                active_housekeeping = HousekeepingTask.objects.filter(
                    room=self.room,
                    status__in=[
                        HousekeepingTask.Status.PENDING,
                        HousekeepingTask.Status.IN_PROGRESS,
                    ],
                ).exists()

                if active_housekeeping:
                    self.room.status = Room.RoomStatus.CLEANING
                else:
                    self.room.status = Room.RoomStatus.AVAILABLE

                self.room.save()

        # Maintenance created timeline event
        if is_new:
            create_timeline_event(
                title="Maintenance Created",
                description=(
                    f"Maintenance ticket '{self.title}' "
                    f"for Room {self.room.number} was created."
                ),
                event_type=TimelineEvent.EventType.MAINTENANCE,
                room_number=self.room.number,
                actor=actor,
            )