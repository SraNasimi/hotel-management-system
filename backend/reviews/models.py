from django.db import models
from guests.models import Guest
from rooms.models import Room


class Review(models.Model):

    class Rating(models.IntegerChoices):
        ONE = 1, "1 Star"
        TWO = 2, "2 Stars"
        THREE = 3, "3 Stars"
        FOUR = 4, "4 Stars"
        FIVE = 5, "5 Stars"

    guest = models.ForeignKey(
        Guest,
        on_delete=models.CASCADE,
        related_name="reviews"
    )

    room = models.ForeignKey(
        Room,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="reviews"
    )

    rating = models.PositiveSmallIntegerField(
        choices=Rating.choices
    )

    comment = models.TextField(
        blank=True
    )

    is_published = models.BooleanField(
        default=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def str(self):
        return f"{self.guest} - {self.rating} Stars"