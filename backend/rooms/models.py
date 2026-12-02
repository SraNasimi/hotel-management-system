
import uuid

from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.db.models import Q
from django.db.models.deletion import ProtectedError


class RoomQuerySet(models.QuerySet):

    def delete(self):
        with transaction.atomic():
            rooms = list(self.select_for_update())

            protected_objects = []

            for room in rooms:
                protected_objects.extend(
                    room.get_operational_history()
                )

            if protected_objects:
                raise ProtectedError(
                    "Rooms with operational history cannot be deleted. "
                    "Deactivate them instead.",
                    protected_objects,
                )

            return super().delete()


class Room(models.Model):

    objects = RoomQuerySet.as_manager()

    class RoomType(models.TextChoices):
        SINGLE = "SINGLE", "Single"
        DOUBLE = "DOUBLE", "Double"
        TWIN = "TWIN", "Twin"
        SUITE = "SUITE", "Suite"

    class RoomStatus(models.TextChoices):
        AVAILABLE = "AVAILABLE", "Available"
        OCCUPIED = "OCCUPIED", "Occupied"
        CLEANING = "CLEANING", "Cleaning"
        MAINTENANCE = "MAINTENANCE", "Maintenance"

    number = models.CharField(max_length=10, unique=True)
    floor = models.PositiveIntegerField()
    room_type = models.CharField(
        max_length=20,
        choices=RoomType.choices
    )
    capacity = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )
    price_per_night = models.PositiveIntegerField(
        validators=[MinValueValidator(1)]
    )
    status = models.CharField(
        max_length=20,
        choices=RoomStatus.choices,
        default=RoomStatus.AVAILABLE
    )
    description = models.TextField(blank=True)
    is_active = models.BooleanField(default=True)

    qr_nonce = models.UUIDField(
        default=uuid.uuid4,
        editable=False,
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=Q(capacity__gte=1),
                name="room_capacity_gte_1",
            ),
            models.CheckConstraint(
                condition=Q(price_per_night__gte=1),
                name="room_price_per_night_gte_1",
            ),
        ]

    # هنگام غیرفعال‌سازی اتاق، QR قبلی را باطل می‌کند.
    def save(self, *args, **kwargs):
        with transaction.atomic():
            if self.pk:
                old_room = Room.objects.select_for_update().get(
                    pk=self.pk
                )

                update_fields = kwargs.get("update_fields")

                is_active_being_saved = (
                    update_fields is None
                    or "is_active" in update_fields
                )

                if (
                    old_room.is_active
                    and not self.is_active
                    and is_active_being_saved
                ):
                    self.qr_nonce = uuid.uuid4()

                    if update_fields is not None:
                        kwargs["update_fields"] = set(update_fields) | {
                            "qr_nonce"
                        }

            return super().save(*args, **kwargs)

    def get_operational_history(self):
        related_objects = [
            self.assets,
            self.asset_history_from,
            self.asset_history_to,
            self.guest_requests,
            self.housekeeping_tasks,
            self.maintenance_tickets,
            self.maintenance_periods,  # سوابق تعمیرات دوره‌ای اتاق
            self.reservations,
            self.reviews,
        ]

        history = []

        for relation in related_objects:
            history.extend(list(relation.all()))

        return history

    def delete(self, *args, **kwargs):
        with transaction.atomic():
            room = Room.objects.select_for_update().get(pk=self.pk)

            protected_objects = room.get_operational_history()

            if protected_objects:
                raise ProtectedError(
                    "Rooms with operational history cannot be deleted. "
                    "Deactivate them instead.",
                    protected_objects,
                )

            return super().delete(*args, **kwargs)

    def __str__(self):
        return f"Room {self.number}"


class RoomMaintenancePeriod(models.Model):

    class MaintenanceType(models.TextChoices):
        PLANNED = "PLANNED", "Planned"
        UNPLANNED = "UNPLANNED", "Unplanned"

    class MaintenanceStatus(models.TextChoices):
        PLANNED = "PLANNED", "Planned"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    room = models.ForeignKey(
        Room,
        on_delete=models.PROTECT,
        related_name="maintenance_periods",
    )

    maintenance_type = models.CharField(
        max_length=20,
        choices=MaintenanceType.choices,
        default=MaintenanceType.UNPLANNED,
    )

    status = models.CharField(
        max_length=20,
        choices=MaintenanceStatus.choices,
        default=MaintenanceStatus.IN_PROGRESS,
    )

    # Planned maintenance start date
    start_date = models.DateField()

    # Estimated maintenance end date
    expected_end_date = models.DateField()

    # Actual maintenance dates
    actual_start_date = models.DateField(
        null=True,
        blank=True,
    )

    actual_end_date = models.DateField(
        null=True,
        blank=True,
    )

    reason = models.TextField()

    created_by = models.ForeignKey(
        "users.User",
        on_delete=models.PROTECT,
        related_name="room_maintenance_periods",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    cancelled_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    class Meta:
        ordering = ["-start_date", "-created_at"]
        constraints = [
            models.CheckConstraint(
                condition=models.Q(
                    expected_end_date__gte=models.F("start_date")
                ),
                name="room_maintenance_expected_end_gte_start",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(actual_start_date__isnull=True)
                    | models.Q(
                        actual_start_date__gte=models.F("start_date")
                    )
                ),
                name="room_maintenance_actual_start_gte_start",
            ),
            models.CheckConstraint(
                condition=(
                    models.Q(actual_end_date__isnull=True)
                    | models.Q(
                        actual_start_date__isnull=False,
                        actual_end_date__gte=models.F(
                            "actual_start_date"
                        ),
                    )
                ),
                name="room_maintenance_actual_end_gte_actual_start",
            ),
        ]

    @property
    def is_active(self):
        return self.status == self.MaintenanceStatus.IN_PROGRESS

    @property
    def is_cancelled(self):
        return self.status == self.MaintenanceStatus.CANCELLED

    def __str__(self):
        return (
            f"Room {self.room.number} maintenance "
            f"({self.start_date} - {self.expected_end_date})"
        )
