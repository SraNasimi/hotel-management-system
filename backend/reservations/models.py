
from django.db import models, transaction
from django.core.exceptions import ValidationError

from guests.models import Guest
from rooms.models import Room
from housekeeping.models import HousekeepingTask
from notifications.models import Notification
from notifications.services import notify_managers_and_reception
from hotel_timeline.utils import create_timeline_event


class Reservation(models.Model):

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        CONFIRMED = "CONFIRMED", "Confirmed"
        CHECKED_IN = "CHECKED_IN", "Checked In"
        CHECKED_OUT = "CHECKED_OUT", "Checked Out"
        CANCELLED = "CANCELLED", "Cancelled"

    guest = models.ForeignKey(
        Guest,
        on_delete=models.CASCADE,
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
        if self.check_in and self.check_out and self.room:
            nights = (self.check_out - self.check_in).days
            self.total_amount = nights * self.room.price_per_night

        super().save(*args, **kwargs)

    def clean(self):
        if self.number_of_guests > self.room.capacity:
            raise ValidationError(
                "Number of guests exceeds the room capacity."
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
        ).exclude(
            pk=self.pk
        )

        if overlapping_reservations.exists():
            raise ValidationError(
                "This room is already reserved for the selected dates."
            )

    @transaction.atomic
    def check_in_guest(self, actor=None):
        if self.status != self.Status.CONFIRMED:
            raise ValidationError(
                "Only confirmed reservations can be checked in."
            )

        self.status = self.Status.CHECKED_IN
        self.room.status = Room.RoomStatus.OCCUPIED

        self.room.save()
        self.save()

        notify_managers_and_reception(
            title="Guest Check-in",
            message=(
                f"{self.guest} has checked in "
                f"to Room {self.room.number}."
            ),
            notification_type=Notification.NotificationType.GENERAL,
        )

        create_timeline_event(
            title="Guest Check-in",
            description=(
                f"{self.guest} checked in "
                f"to Room {self.room.number}."
            ),
            event_type="CHECK_IN",
            room_number=self.room.number,
            actor=actor,
        )

    @transaction.atomic
    def check_out_guest(self, actor=None):
        if self.status != self.Status.CHECKED_IN:
            raise ValidationError(
                "Only checked-in reservations can be checked out."
            )

        self.status = self.Status.CHECKED_OUT
        self.room.status = Room.RoomStatus.CLEANING

        self.room.save()
        self.save()

        HousekeepingTask.objects.get_or_create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
            defaults={
                "notes": "Room cleaning required after guest check-out."
            },
        )

        create_timeline_event(
            title="Guest Check-out",
            description=(
                f"{self.guest} checked out "
                f"from Room {self.room.number}."
            ),
            event_type="CHECK_OUT",
            room_number=self.room.number,
            actor=actor,
        )