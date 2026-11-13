
from django.db import models, transaction
from guests.models import Guest
from rooms.models import Room
from reservations.models import Reservation
from hotel_timeline.utils import create_timeline_event


class Review(models.Model):

    class Rating(models.IntegerChoices):
        ONE = 1, "1 Star"
        TWO = 2, "2 Stars"
        THREE = 3, "3 Stars"
        FOUR = 4, "4 Stars"
        FIVE = 5, "5 Stars"

    guest = models.ForeignKey(
        Guest,
        on_delete=models.PROTECT,
        related_name="reviews",
    )

    reservation = models.OneToOneField(
        Reservation,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="review",
    )

    room = models.ForeignKey(
        Room,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviews",
    )

    rating = models.PositiveSmallIntegerField(
        choices=Rating.choices,
    )

    comment = models.TextField(
        blank=True,
    )

    is_published = models.BooleanField(
        default=True,
    )

    staff_reply = models.TextField(
        blank=True,
    )

    replied_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    @transaction.atomic
    def save(self, *args, **kwargs):
        is_new = self.pk is None

        super().save(*args, **kwargs)

        if is_new:
            room_number = self.room.number if self.room else ""

            create_timeline_event(
                title="New Review",
                description=(
                    f"New review from {self.guest} "
                    f"with rating {self.rating} Stars."
                ),
                event_type="REVIEW",
                room_number=room_number,
            )

    def __str__(self):
        return f"{self.guest} - {self.rating} Stars"