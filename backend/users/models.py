from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):

    class Role(models.TextChoices):
        MANAGER = "MANAGER", "Manager"
        RECEPTION = "RECEPTION", "Reception"
        HOUSEKEEPING = "HOUSEKEEPING", "Housekeeping"
        MAINTENANCE = "MAINTENANCE", "Maintenance"
        INVENTORY = "INVENTORY", "Inventory"

    role = models.CharField(
        max_length=20,
        choices=Role.choices,
        default=Role.RECEPTION
    )

class MaintenanceSkill(models.Model):
    name = models.CharField(max_length=100, unique=True)
    description = models.TextField(blank=True)

    employees = models.ManyToManyField(
        User,
        related_name="maintenance_skills",
        blank=True,
    )

    def __str__(self):
        return self.name