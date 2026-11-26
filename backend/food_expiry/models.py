from django.core.validators import MinValueValidator
from django.db import models
from django.utils import timezone
from decimal import Decimal

from hotel_timeline.utils import create_timeline_event
from django.db import transaction
from django.core.exceptions import ValidationError


class Food(models.Model):

    class Unit(models.TextChoices):
        PIECE = "PIECE", "Piece"
        KILOGRAM = "KG", "Kilogram"
        LITER = "LITER", "Liter"
        BOX = "BOX", "Box"

    name = models.CharField(
        max_length=200,
        unique=True
    )

    category = models.CharField(
        max_length=100
    )

    unit = models.CharField(
        max_length=20,
        choices=Unit.choices,
        default=Unit.PIECE
    )

    def __str__(self):
        return self.name


class FoodItem(models.Model):

    food = models.OneToOneField(
        Food,
        on_delete=models.PROTECT,
        related_name="inventory_item"
    )

    minimum_quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)]
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    updated_at = models.DateTimeField(
        auto_now=True
    )

    def __str__(self):
        return self.food.name

    @property
    def name(self):
        return self.food.name

    @property
    def category(self):
        return self.food.category

    @property
    def unit(self):
        return self.food.unit

    def total_quantity(self):
        return sum(
            stock.quantity
            for stock in self.stocks.all()
        )

    def is_low_stock(self):
        total = self.total_quantity()

        return (
            total > 0
            and total <= self.minimum_quantity
        )

class FoodStock(models.Model):

    item = models.ForeignKey(
        FoodItem,
        on_delete=models.CASCADE,
        related_name="stocks"
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))]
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
        return (
            f"{self.item.food.name} - "
            f"{self.quantity} - "
            f"{self.expiration_date}"
        )

    def is_expired(self):
        return self.expiration_date < timezone.now().date()

    def is_expiring_soon(self, days=3):
        today = timezone.now().date()
        warning_date = today + timezone.timedelta(days=days)

        return today <= self.expiration_date <= warning_date


class FoodStockMovement(models.Model):

    class MovementType(models.TextChoices):
        IN = "IN", "Stock In"
        OUT = "OUT", "Stock Out"

    stock = models.ForeignKey(
        FoodStock,
        on_delete=models.CASCADE,
        related_name="movements"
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

    is_applied = models.BooleanField(
        default=False,
        editable=False,
    )

    def __str__(self):
        return (
            f"{self.stock.item.food.name} - "
            f"{self.movement_type} - "
            f"{self.quantity}"
        )

    def clean(self):
        from django.core.exceptions import ValidationError

        if self.movement_type == self.MovementType.OUT:
            if self.quantity > self.stock.quantity:
                raise ValidationError(
                    "Stock Out quantity cannot be greater than available stock."
                )

    @transaction.atomic
    def apply_movement(self, actor=None):
        # قفل‌کردن رکورد حرکت برای جلوگیری از اعمال تکراری
        movement = FoodStockMovement.objects.select_for_update().get(
            pk=self.pk
        )

        if movement.is_applied:
            self.is_applied = True
            return

        # قفل‌کردن محموله
        stock = FoodStock.objects.select_for_update().get(
            pk=movement.stock_id
        )

        # قفل‌کردن آیتم غذا برای هماهنگی تغییرات همه محموله‌های آن
        item = FoodItem.objects.select_for_update().get(
            pk=stock.item_id
        )

        # بررسی وضعیت موجودی کل پیش از اعمال حرکت
        was_low_stock = item.is_low_stock()

        if movement.movement_type == self.MovementType.IN:
            stock.quantity += movement.quantity

        elif movement.movement_type == self.MovementType.OUT:
            # بررسی مجدد موجودی پس از قفل‌گذاری
            if movement.quantity > stock.quantity:
                raise ValidationError(
                    "Stock Out quantity cannot be greater than available stock."
                )

            stock.quantity -= movement.quantity

        else:
            raise ValidationError("Invalid stock movement type.")

        stock.save(update_fields=["quantity", "updated_at"])

        # ثبت رویداد تایم‌لاین در همان تراکنش
        create_timeline_event(
            title="Food Inventory Movement",
            description=(
                f"{movement.movement_type}: "
                f"{movement.quantity} "
                f"{item.food.unit} "
                f"of {item.food.name}."
            ),
            event_type="INVENTORY",
            actor=actor,
        )

        # ثبت حرکت به‌عنوان اعمال‌شده
        movement.is_applied = True
        movement.save(update_fields=["is_applied"])

        # ارسال اعلان فقط هنگام عبور از حداقل موجودی
        is_low_stock = item.is_low_stock()

        if not was_low_stock and is_low_stock:
            from notifications.models import Notification
            from notifications.services import notify_managers_and_inventory

            notify_managers_and_inventory(
                title="Low Food Stock Alert",
                message=(
                    f"{item.food.name} food stock is low. "
                    f"Current quantity: "
                    f"{item.total_quantity()}, "
                    f"minimum required: "
                    f"{item.minimum_quantity}."
                ),
                notification_type=Notification.NotificationType.LOW_STOCK,
            )

        # به‌روزرسانی نمونه فعلی
        self.is_applied = True