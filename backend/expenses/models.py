
from datetime import date
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.core.validators import MinValueValidator
from django.db import models, transaction

from users.models import User
from hotel_timeline.utils import create_timeline_event


class Expense(models.Model):

    class Category(models.TextChoices):
        SALARY = "SALARY", "Salary"
        PURCHASE = "PURCHASE", "Purchase"
        MAINTENANCE = "MAINTENANCE", "Maintenance"
        FOOD = "FOOD", "Food"
        UTILITIES = "UTILITIES", "Utilities"
        OTHER = "OTHER", "Other"

    class PaymentMethod(models.TextChoices):
        CASH = "CASH", "Cash"
        CARD = "CARD", "Card"
        TRANSFER = "TRANSFER", "Bank Transfer"

    title = models.CharField(
        max_length=200
    )

    category = models.CharField(
        max_length=20,
        choices=Category.choices
    )

    amount = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        validators=[MinValueValidator(Decimal("0.01"))],
    )

    description = models.TextField(
        blank=True
    )

    payment_method = models.CharField(
        max_length=20,
        choices=PaymentMethod.choices,
        default=PaymentMethod.CARD
    )

    expense_date = models.DateField()

    recorded_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="recorded_expenses"
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    class Meta:
        constraints = [
            models.CheckConstraint(
                condition=models.Q(amount__gt=0),
                name="expense_amount_gt_zero",
            ),
        ]

    def clean(self):
        super().clean()

        if self.expense_date and self.expense_date > date.today():
            raise ValidationError({
                "expense_date": "Expense date cannot be in the future."
            })

    def __str__(self):
        return f"{self.title} - {self.amount}"

    @transaction.atomic
    def save(self, *args, **kwargs):
        is_new = self.pk is None

        super().save(*args, **kwargs)

        if is_new:
            create_timeline_event(
                title="Expense Recorded",
                description=(
                    f"Expense '{self.title}' "
                    f"of {self.amount} was recorded."
                ),
                event_type="EXPENSE",
                actor=self.recorded_by,
            )

    @classmethod
    def total_expenses(cls):
        from django.db.models import Sum

        result = cls.objects.aggregate(
            total=Sum("amount")
        )

        return result["total"] or 0