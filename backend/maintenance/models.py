
from django.db import models, transaction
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

    # اتصال تیکت به دوره تعمیرات اتاق
    maintenance_period = models.OneToOneField(
        "rooms.RoomMaintenancePeriod",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="maintenance_ticket",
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

    def __str__(self):
        return f"Room {self.room.number} - {self.title}"

    @transaction.atomic
    def save(self, *args, actor=None, **kwargs):
        is_new = self.pk is None
        old_status = None
        old_room_id = None

        if not is_new:
            old_ticket = (
                MaintenanceTicket.objects
                .select_for_update()
                .get(pk=self.pk)
            )

            old_status = old_ticket.status
            old_room_id = old_ticket.room_id

        # ثبت زمان حل شدن تیکت
        if (
            old_status != self.Status.RESOLVED
            and self.status == self.Status.RESOLVED
        ):
            self.resolved_at = timezone.now()

        super().save(*args, **kwargs)

        # ارسال اعلان برای تعمیرات با اولویت بالا یا فوری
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

        # ثبت شروع تعمیرات در تاریخچه هتل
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

        # ثبت حل شدن تعمیرات در تاریخچه هتل
        if (
            old_status == self.Status.IN_PROGRESS
            and self.status == self.Status.RESOLVED
        ):
            create_timeline_event(
                title="Maintenance Resolved",
                description=(
                    f"Maintenance ticket '{self.title}' "
                    f"for Room {self.room.number} was resolved."
                ),
                event_type=TimelineEvent.EventType.MAINTENANCE,
                room_number=self.room.number,
                actor=actor,
            )

        # ثبت بسته شدن تیکت در تاریخچه هتل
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

        # به‌روزرسانی وضعیت اتاق قبلی در صورت تغییر اتاق تیکت
        from rooms.services import refresh_room_status

        if old_room_id and old_room_id != self.room_id:
            old_room = Room.objects.get(pk=old_room_id)
            refresh_room_status(old_room)

        # به‌روزرسانی وضعیت اتاق فعلی
        refresh_room_status(self.room)

        # ثبت ایجاد تیکت در تاریخچه هتل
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
