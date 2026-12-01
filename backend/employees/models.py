import secrets

from django.db import models
from users.models import User
from validators import validate_phone, validate_national_id


class Employee(models.Model):

    user = models.OneToOneField(
        User,
        on_delete=models.PROTECT,
        null=True,
        blank=True,
        related_name="employee_profile",
    )

    first_name = models.CharField(
        max_length=150,
        blank=True,
    )

    last_name = models.CharField(
        max_length=150,
        blank=True,
    )

    role = models.CharField(
        max_length=20,
        choices=User.Role.choices,
        blank=True,
        default="",
    )

    activation_code = models.CharField(
        max_length=64,
        unique=True,
        null=True,
        blank=True,
        editable=False,
    )

    phone = models.CharField(
        max_length=20,
        validators=[validate_phone],
    )

    national_id = models.CharField(
        max_length=20,
        blank=True,
        validators=[validate_national_id],
    )

    department = models.CharField(
        max_length=100,
        blank=True,
    )

    position = models.CharField(
        max_length=100,
    )

    hire_date = models.DateField(
        null=True,
        blank=True,
    )

    salary = models.PositiveIntegerField(
        null=True,
        blank=True,
    )

    is_active = models.BooleanField(
        default=True,
    )

    notes = models.TextField(
        blank=True,
    )

    created_at = models.DateTimeField(
        auto_now_add=True,
    )

    def save(self, *args, **kwargs):
        if not self.user and not self.activation_code:
            self.activation_code = secrets.token_urlsafe(16)

        super().save(*args, **kwargs)

    def __str__(self):
        full_name = f"{self.first_name} {self.last_name}".strip()

        if not full_name and self.user:
            full_name = self.user.get_full_name()

        if not full_name:
            full_name = f"Employee #{self.pk or 'New'}"

        return f"{full_name} - {self.position}"