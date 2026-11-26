from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models, transaction
from django.utils import timezone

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
        return (
            self.quantity > 0
            and self.quantity <= self.minimum_quantity
        )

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

    # زمان اعمال موفق حرکت؛ مقدار خالی یعنی هنوز اعمال نشده است.
    applied_at = models.DateTimeField(
        null=True,
        blank=True,
        editable=False,
    )

    def __str__(self):
        return f"{self.item.name} - {self.movement_type} - {self.quantity}"

    @transaction.atomic
    def apply_movement(self, actor=None):
        # قفل‌کردن رکورد حرکت برای جلوگیری از اعمال هم‌زمان و تکراری
        movement = (
            StockMovement.objects
            .select_for_update()
            .get(pk=self.pk)
        )

        # جلوگیری از اعمال دوباره یک حرکت
        if movement.applied_at is not None:
            return

        # قفل‌کردن کالا و دریافت موجودی تازه از دیتابیس
        item = InventoryItem.objects.select_for_update().get(
            pk=movement.item_id
        )

        was_low_stock = item.is_low_stock()

        if movement.movement_type == self.MovementType.IN:
            item.quantity += movement.quantity

        elif movement.movement_type == self.MovementType.OUT:
            # بررسی مجدد موجودی پس از قفل‌کردن کالا
            if movement.quantity > item.quantity:
                raise ValidationError(
                    "Stock Out quantity cannot be greater than available stock."
                )

            item.quantity -= movement.quantity

        else:
            raise ValidationError("Invalid stock movement type.")

        item.save(update_fields=["quantity", "updated_at"])

        # ثبت رویداد تایم‌لاین در همان تراکنش
        create_timeline_event(
            title="Inventory Movement",
            description=(
                f"{movement.movement_type}: {movement.quantity} "
                f"{item.unit} of {item.name}."
            ),
            event_type="INVENTORY",
            actor=actor,
        )

        is_low_stock = item.is_low_stock()

        # فقط هنگام عبور موجودی از حد مجاز، اعلان ایجاد می‌شود
        if not was_low_stock and is_low_stock:
            from notifications.models import Notification
            from notifications.services import notify_managers

            notify_managers(
                title="Low Stock Alert",
                message=f"{item.name} stock is low.",
                notification_type=Notification.NotificationType.LOW_STOCK,
            )

        # ثبت زمان اعمال پس از موفقیت تمام مراحل
        movement.applied_at = timezone.now()
        movement.save(update_fields=["applied_at"])

        # به‌روزرسانی نمونه فعلی برای فراخوانی‌های بعدی
        self.applied_at = movement.applied_at
        self.item = item

    def clean(self):

        if self.movement_type == self.MovementType.OUT:
            if self.quantity > self.item.quantity:
                raise ValidationError(
                    "Stock Out quantity cannot be greater than available stock."
                )
