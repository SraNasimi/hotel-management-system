from django.db import models
from guests.models import Guest
from rooms.models import Room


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
        related_name="reservations"
    )

    room = models.ForeignKey(
        Room,
        on_delete=models.PROTECT,
        related_name="reservations"
    )

    check_in = models.DateField()
    check_out = models.DateField()

    number_of_guests = models.PositiveIntegerField(default=1)

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    notes = models.TextField(blank=True)

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def str(self):
        return f"{self.guest} - Room {self.room.number}"
    
    def check_in_guest(self):
        self.status = self.Status.CHECKED_IN
        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save()
        self.save()


    def check_out_guest(self):
        self.status = self.Status.CHECKED_OUT
        self.room.status = Room.RoomStatus.CLEANING
        self.room.save()
        self.save()