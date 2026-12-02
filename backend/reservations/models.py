
from django.db import models, transaction
from django.core.exceptions import ValidationError

from guests.models import Guest
from rooms.models import Room, RoomMaintenancePeriod
from housekeeping.models import HousekeepingTask
from notifications.models import Notification
from notifications.services import notify_managers_and_reception
from hotel_timeline.utils import create_timeline_event
from django.utils import timezone


class Reservation(models.Model):

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        CONFIRMED = "CONFIRMED", "Confirmed"
        CHECKED_IN = "CHECKED_IN", "Checked In"
        CHECKED_OUT = "CHECKED_OUT", "Checked Out"
        CANCELLED = "CANCELLED", "Cancelled"

    guest = models.ForeignKey(
        Guest,
        on_delete=models.PROTECT,
        related_name="reservations",
    )

    room = models.ForeignKey(
        Room,
        on_delete=models.PROTECT,
        related_name="reservations",
    )

    check_in = models.DateField()
    check_out = models.DateField()

    number_of_guests = models.PositiveIntegerField(default=1)

    total_amount = models.PositiveIntegerField(default=0)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return f"{self.guest} - Room {self.room.number}"

    def save(self, *args, **kwargs):
        booking_changed = self.pk is None

        if self.pk:
            original = (
                Reservation.objects
                .filter(pk=self.pk)
                .values("room_id", "check_in", "check_out")
                .first()
            )

            if original:
                booking_changed = (
                    original["room_id"] != self.room_id
                    or original["check_in"] != self.check_in
                    or original["check_out"] != self.check_out
                )

        if booking_changed and self.check_in and self.check_out and self.room:
            nights = (self.check_out - self.check_in).days
            self.total_amount = nights * self.room.price_per_night

        super().save(*args, **kwargs)

    def clean(self):
        if self.number_of_guests < 1:
            raise ValidationError(
                "Number of guests must be at least 1."
            )

        if self.number_of_guests > self.room.capacity:
            raise ValidationError(
                f"The number of guests exceeds the room capacity "
                f"({self.room.capacity})."
            )

        booking_changed = True

        if self.pk:
            original = (
                Reservation.objects
                .filter(pk=self.pk)
                .values("room_id", "check_in", "check_out")
                .first()
            )

            if original:
                booking_changed = (
                    original["room_id"] != self.room_id
                    or original["check_in"] != self.check_in
                    or original["check_out"] != self.check_out
                )

        if self.room_id:
            if booking_changed and not self.room.is_active:
                raise ValidationError(
                    "Inactive rooms cannot be used for new or modified reservations."
                )

        if self.room.status in [
            Room.RoomStatus.CLEANING,
            Room.RoomStatus.MAINTENANCE,
        ]:
            raise ValidationError(
                "This room is not available for reservation."
            )

        if self.check_in >= self.check_out:
            raise ValidationError(
                "Check-out date must be after check-in date."
            )

        overlapping_reservations = Reservation.objects.filter(
            room=self.room,
            check_in__lt=self.check_out,
            check_out__gt=self.check_in,
            status__in=[
                self.Status.PENDING,
                self.Status.CONFIRMED,
                self.Status.CHECKED_IN,
            ],
        ).exclude(pk=self.pk)

        if overlapping_reservations.exists():
            raise ValidationError(
                "This room is already reserved for the selected dates."
            )

        # بررسی تداخل تاریخ رزرو با دوره‌های تعمیر اتاق
        # فقط هنگام ایجاد یا تغییر اطلاعات اصلی رزرو
        if booking_changed:
            overlapping_maintenance = RoomMaintenancePeriod.objects.filter(
                room=self.room,
                status__in=[
                    RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                    RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
                ],
                start_date__lt=self.check_out,
                expected_end_date__gte=self.check_in,
            )

            if overlapping_maintenance.exists():
                raise ValidationError(
                    "This room is scheduled for maintenance during the selected dates."
                )

    def _get_locked_reservation_for_transition(self):
        """
        Lock the room first and then the reservation.

        This provides a consistent lock order for check-in and
        check-out operations, including calls from Django Admin.
        """

        # Read the room ID without locking the reservation.
        initial_room_id = (
            Reservation.objects
            .filter(pk=self.pk)
            .values_list("room_id", flat=True)
            .get()
        )

        # Lock the room first.
        Room.objects.select_for_update().get(
            pk=initial_room_id
        )

        # Lock the reservation after acquiring the room lock.
        reservation = (
            Reservation.objects
            .select_for_update()
            .get(pk=self.pk)
        )

        # Detect a concurrent room change.
        if reservation.room_id != initial_room_id:
            raise ValidationError(
                "The reservation room was changed by another operation. "
                "Please refresh and try again."
            )

        return reservation

    @transaction.atomic
    def check_in_guest(self, actor=None):
        reservation = self._get_locked_reservation_for_transition()

        # فقط رزروهای تأییدشده امکان ورود دارند
        if reservation.status != self.Status.CONFIRMED:
            raise ValidationError(
                "Only confirmed reservations can be checked in."
            )

        today = timezone.localdate()

        # جلوگیری از ورود قبل از تاریخ رزرو
        if today < reservation.check_in:
            raise ValidationError(
                "Check-in is not allowed before the reservation arrival date."
            )

        # جلوگیری از ورود در روز خروج یا پس از منقضی شدن رزرو
        if today >= reservation.check_out:
            raise ValidationError(
                "Check-in is not allowed on or after the reservation departure date."
            )

        # بررسی تعمیر برنامه‌ریزی‌شده‌ای که تاریخ شروع آن فرا رسیده است
        due_maintenance = RoomMaintenancePeriod.objects.filter(
            room_id=reservation.room_id,
            status__in=[
                RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
            ],
            start_date__lt=reservation.check_out,
            expected_end_date__gte=reservation.check_in,
        )

        # جلوگیری از ورود مهمان حتی اگر Scheduler هنوز تعمیر را شروع نکرده باشد
        if due_maintenance.exists():
            raise ValidationError(
                "Check-in is not allowed because room maintenance is scheduled to start."
            )


        # بررسی آماده بودن اتاق قبل از ورود مهمان
        from rooms.services import refresh_room_status

        refresh_room_status(reservation.room)
        reservation.room.refresh_from_db(fields=["status"])

        if reservation.room.status != reservation.room.RoomStatus.AVAILABLE:
            raise ValidationError(
                "Check-in is not allowed because the room is not ready."
            )

        # ثبت ورود مهمان
        reservation.status = self.Status.CHECKED_IN
        reservation.save()

        # به‌روزرسانی وضعیت فیزیکی اتاق پس از ورود
        refresh_room_status(reservation.room)

        # ارسال اعلان ورود مهمان
        notify_managers_and_reception(
            title="Guest Check-in",
            message=(
                f"{reservation.guest} has checked in "
                f"to Room {reservation.room.number}."
            ),
            notification_type=Notification.NotificationType.GENERAL,
        )

        # ثبت رویداد ورود در Timeline
        create_timeline_event(
            title="Guest Check-in",
            description=(
                f"{reservation.guest} checked in "
                f"to Room {reservation.room.number}."
            ),
            event_type="CHECK_IN",
            room_number=reservation.room.number,
            actor=actor,
        )

        self.refresh_from_db()

    @transaction.atomic
    def check_out_guest(self, actor=None):
        reservation = self._get_locked_reservation_for_transition()

        if reservation.status != self.Status.CHECKED_IN:
            raise ValidationError(
                "Only checked-in reservations can be checked out."
            )

        reservation.status = self.Status.CHECKED_OUT
        reservation.save()

        # The room is already locked.
        room = reservation.room

        # Check whether an active housekeeping task already exists.
        active_housekeeping = HousekeepingTask.objects.filter(
            room=room,
            status__in=[
                HousekeepingTask.Status.PENDING,
                HousekeepingTask.Status.IN_PROGRESS,
            ],
        ).exists()

        # Create a task only if no active task exists.
        if not active_housekeeping:
            HousekeepingTask.objects.create(
                room=room,
                notes="Room cleaning required after guest check-out.",
            )

        # Recalculate room status through the central service.
        from rooms.services import refresh_room_status

        refresh_room_status(room)

        create_timeline_event(
            title="Guest Check-out",
            description=(
                f"{reservation.guest} checked out "
                f"from Room {room.number}."
            ),
            event_type="CHECK_OUT",
            room_number=room.number,
            actor=actor,
        )

        # Synchronize the original instance with the database.
        self.refresh_from_db()