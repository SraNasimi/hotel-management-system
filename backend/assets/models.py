
from django.db import models
from rooms.models import Room
from users.models import User, MaintenanceSkill
from django.core.validators import MinValueValidator
from datetime import date

from django.core.exceptions import ValidationError


class Asset(models.Model):
    class AssetType(models.TextChoices):
        AIR_CONDITIONER = "AIR_CONDITIONER", "Air Conditioner"
        TV = "TV", "TV"
        REFRIGERATOR = "REFRIGERATOR", "Refrigerator"
        HAIR_DRYER = "HAIR_DRYER", "Hair Dryer"
        SAFE = "SAFE", "Safe"
        ELECTRIC_KETTLE = "ELECTRIC_KETTLE", "Electric Kettle"
        IRON = "IRON", "Iron"
        TELEPHONE = "TELEPHONE", "Telephone"
        MIRROR = "MIRROR", "Mirror"
        BED = "BED", "Bed"
        VACUUM_CLEANER = "VACUUM_CLEANER", "Vacuum Cleaner"
        WASHING_MACHINE = "WASHING_MACHINE", "Washing Machine"
        DRYER = "DRYER", "Dryer"
        OTHER = "OTHER", "Other"

    class Status(models.TextChoices):
        ACTIVE = "ACTIVE", "Active"
        UNDER_MAINTENANCE = "UNDER_MAINTENANCE", "Under Maintenance"
        DAMAGED = "DAMAGED", "Damaged"
        RETIRED = "RETIRED", "Retired"
        LOST = "LOST", "Lost"

    code = models.CharField(max_length=50, unique=True)
    name = models.CharField(max_length=200)

    asset_type = models.CharField(
        max_length=30,
        choices=AssetType.choices,
    )

    room = models.ForeignKey(
        Room,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assets",
    )

    maintenance_skill = models.ForeignKey(
        MaintenanceSkill,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assets",
    )

    location = models.CharField(max_length=200, blank=True)

    status = models.CharField(
        max_length=30,
        choices=Status.choices,
        default=Status.ACTIVE,
    )

    # مشخص می‌کند خرابی این دارایی باعث غیرقابل رزرو شدن اتاق می‌شود یا خیر
    is_room_critical = models.BooleanField(
        default=False,
        verbose_name="Affects Room Availability",
    )

    purchase_date = models.DateField(null=True, blank=True)
    purchase_price = models.PositiveIntegerField(default=0)
    description = models.TextField(blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    def __str__(self):
        return f"{self.code} - {self.name}"


class AssetHistory(models.Model):
    asset = models.ForeignKey(
        Asset,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="history",
    )

    asset_code_snapshot = models.CharField(
        max_length=50,
        default="",
    )

    asset_name_snapshot = models.CharField(
        max_length=200,
        default="",
    )

    action = models.CharField(max_length=100)

    from_room = models.ForeignKey(
        Room,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="asset_history_from",
    )

    to_room = models.ForeignKey(
        Room,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="asset_history_to",
    )

    description = models.TextField(blank=True)

    performed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="asset_history_actions",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def save(self, *args, **kwargs):
        if self.asset_id:
            if not self.asset_code_snapshot:
                self.asset_code_snapshot = self.asset.code

            if not self.asset_name_snapshot:
                self.asset_name_snapshot = self.asset.name

        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.asset_code_snapshot} - {self.action}"


class PreventiveMaintenancePlan(models.Model):
    asset = models.ForeignKey(
        Asset,
        on_delete=models.PROTECT,
        related_name="preventive_maintenance_plans",
    )

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    interval_days = models.PositiveIntegerField(
        validators=[MinValueValidator(1)],
    )

    last_service_date = models.DateField(
        null=True,
        blank=True,
    )

    next_due_date = models.DateField()

    assigned_to = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="preventive_maintenance_plans",
    )

    is_active = models.BooleanField(default=True)

    last_generated_due_date = models.DateField(
        null=True,
        blank=True,
    )

    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="created_preventive_maintenance_plans",
    )

    created_at = models.DateTimeField(auto_now_add=True)
    updated_at = models.DateTimeField(auto_now=True)

    # جلوگیری از ثبت تاریخ آخرین سرویس در آینده
    def clean(self):
        super().clean()

        if (
            self.last_service_date is not None
            and self.last_service_date > date.today()
        ):
            raise ValidationError({
                "last_service_date": (
                    "Last service date cannot be in the future."
                )
            })

    class Meta:
        ordering = ["next_due_date", "id"]

    def __str__(self):
        return f"{self.asset.code} - {self.title}"


class PreventiveMaintenanceRecord(models.Model):
    plan = models.ForeignKey(
        PreventiveMaintenancePlan,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="service_records",
    )

    asset = models.ForeignKey(
        Asset,
        on_delete=models.PROTECT,
        related_name="preventive_maintenance_records",
    )

    serviced_on = models.DateField()

    performed_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="preventive_maintenance_records",
    )

    description = models.TextField(blank=True)

    cost = models.DecimalField(
        max_digits=12,
        decimal_places=2,
        default=0,
        validators=[MinValueValidator(0)],
    )

    expense = models.OneToOneField(
        "expenses.Expense",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="preventive_maintenance_record",
    )

    created_at = models.DateTimeField(auto_now_add=True)

    # جلوگیری از ثبت سرویس با تاریخ آینده
    def clean(self):
        super().clean()

        if self.serviced_on and self.serviced_on > date.today():
            raise ValidationError({
                "serviced_on": (
                    "Service date cannot be in the future."
                )
            })

    class Meta:
        ordering = ["-serviced_on", "-id"]

    def __str__(self):
        return f"{self.asset.code} - Service on {self.serviced_on}"
