from django.core.validators import MinValueValidator
from django.db import models, transaction
from users.models import User
from inventory.models import InventoryItem
from notifications.models import Notification
from notifications.services import notify_managers
from hotel_timeline.utils import create_timeline_event
from decimal import Decimal



class PurchaseRequest(models.Model):

    class Priority(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        URGENT = "URGENT", "Urgent"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        APPROVED = "APPROVED", "Approved"
        REJECTED = "REJECTED", "Rejected"
        COMPLETED = "COMPLETED", "Completed"

    item = models.ForeignKey(
        InventoryItem,
        on_delete=models.PROTECT,
        related_name="purchase_requests"
    )

    quantity = models.DecimalField(
        max_digits=10,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))]
    )

    requested_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        related_name="purchase_requests"
    )

    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.MEDIUM
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING
    )

    reason = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)

    approved_at = models.DateTimeField(
        null=True,
        blank=True
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True
    )

    def __str__(self):
        return f"{self.item.name} - {self.quantity}"

    @transaction.atomic
    def save(self, *args, **kwargs):
        is_new = self.pk is None

        super().save(*args, **kwargs)

        if is_new and self.status == self.Status.PENDING:
            notify_managers(
                title="New Purchase Request",
                message=(
                    f"New purchase request for {self.item.name} "
                    f"- Quantity: {self.quantity}"
                ),
                notification_type=Notification.NotificationType.GENERAL,
            )

    def approve_request(self):
        from django.utils import timezone

        self.status = self.Status.APPROVED
        self.approved_at = timezone.now()
        self.save()

        # تکمیل تراکنشی خرید با قفل ردیف برای جلوگیری از تکمیل هم‌زمان
    @transaction.atomic
    def complete_purchase(self, actor=None):
        from django.utils import timezone
        from inventory.models import StockMovement

        purchase = (
            PurchaseRequest.objects
            .select_for_update()
            .get(pk=self.pk)
        )

        if purchase.status != self.Status.APPROVED:
            self.refresh_from_db()
            return

        item = (
            InventoryItem.objects
            .select_for_update()
            .get(pk=purchase.item_id)
        )

        movement = StockMovement.objects.create(
            item=item,
            movement_type=StockMovement.MovementType.IN,
            quantity=purchase.quantity,
            description=f"Purchase request completed: {purchase.id}",
        )

        movement.apply_movement(actor=actor)

        purchase.status = self.Status.COMPLETED
        purchase.completed_at = timezone.now()
        purchase.save(update_fields=["status", "completed_at"])

        self.status = purchase.status
        self.completed_at = purchase.completed_at

        create_timeline_event(
            title="Purchase Completed",
            description=(
                f"Purchase of {purchase.quantity} {item.unit} "
                f"of {item.name} was completed."
            ),
            event_type="PURCHASE",
            actor=actor,
        )