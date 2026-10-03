from django.db import models
from users.models import User


class Employee(models.Model):

    user = models.OneToOneField(
    User,
    on_delete=models.SET_NULL,
    null=True,
    blank=True,
    related_name="employee_profile"
)

    phone = models.CharField(max_length=20)

    national_id = models.CharField(
        max_length=20,
        blank=True
    )

    department = models.CharField(
        max_length=100,
        blank=True
    )

    position = models.CharField(
        max_length=100
    )

    hire_date = models.DateField(
        null=True,
        blank=True
    )

    salary = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        null=True,
        blank=True
    )

    is_active = models.BooleanField(
        default=True
    )

    notes = models.TextField(
        blank=True
    )

    created_at = models.DateTimeField(
        auto_now_add=True
    )

    def __str__(self):
        return f"{self.user.get_full_name()} - {self.position}"