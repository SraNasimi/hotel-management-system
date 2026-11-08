from django.core.validators import MinValueValidator
from django.db import models
from decimal import Decimal

from hotel_timeline.utils import create_timeline_event


class InventoryItem(models.Model):

    class Unit(models.TextChoices):
        PIECE = "PIECE", "Piece"
        BOX = "BOX", "Box"
        KILOGRAM = "KG", "Kilogram"
        LITER = "LITER", "Liter"

    name = models.CharField(max_length=200)

    category = models.CharField(
        max_length=100
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)]
    )

    minimum_quantity = models.DecimalField(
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

    unit_price = models.PositiveIntegerField(
        default=0
    )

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

    def is_low_stock(self):
        return self.quantity <= self.minimum_quantity


class StockMovement(models.Model):

    class MovementType(models.TextChoices):
        IN = "IN", "Stock In"
        OUT = "OUT", "Stock Out"

    item = models.ForeignKey(
        InventoryItem,
        on_delete=models.PROTECT,
        related_name="stock_movements"
    )

    movement_type = models.CharField(
        max_length=10,
        choices=MovementType.choices
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))]
    )

    description = models.TextField(
        blank=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return f"{self.item.name} - {self.movement_type} - {self.quantity}"

    def apply_movement(self, actor=None):

        was_low_stock = self.item.is_low_stock()

        if self.movement_type == self.MovementType.IN:
            self.item.quantity += self.quantity

        elif self.movement_type == self.MovementType.OUT:
            self.item.quantity -= self.quantity

        self.item.save()

        create_timeline_event(
            title="Inventory Movement",
            description=f"{self.movement_type}: {self.quantity} {self.item.unit} of {self.item.name}.",
            event_type="INVENTORY",
            actor=actor,
        )

        is_low_stock = self.item.is_low_stock()

        if not was_low_stock and is_low_stock:
            from notifications.models import Notification
            from notifications.services import notify_managers

            notify_managers(
                title="Low Stock Alert",
                message=f"{self.item.name} stock is low.",
                notification_type=Notification.NotificationType.LOW_STOCK,
            )

    def clean(self):
        from django.core.exceptions import ValidationError

        if self.movement_type == self.MovementType.OUT:
            if self.quantity > self.item.quantity:
                raise ValidationError(
                    "Stock Out quantity cannot be greater than available stock."
                )