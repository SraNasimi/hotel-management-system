from django.core.validators import MinValueValidator
from django.db import models


class FoodItem(models.Model):

    class Unit(models.TextChoices):
        PIECE = "PIECE", "Piece"
        KILOGRAM = "KG", "Kilogram"
        LITER = "LITER", "Liter"
        BOX = "BOX", "Box"

    name = models.CharField(
        max_length=200
    )

    category = models.CharField(
        max_length=100
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)]
    )

    unit = models.CharField(
        max_length=20,
        choices=Unit.choices,
        default=Unit.PIECE
    )

    expiration_date = models.DateField()

    description = models.TextField(
        blank=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    def __str__(self):
        return self.name

    def is_expiring_soon(self, days=3):
        from django.utils import timezone
        from datetime import timedelta

        today = timezone.now().date()
        warning_date = today + timedelta(days=days)

        return today <= self.expiration_date <= warning_date