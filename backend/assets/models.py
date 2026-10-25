from django.db import models
from rooms.models import Room
from users.models import User, MaintenanceSkill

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
        on_delete=models.CASCADE,
        related_name="history",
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

def __str__(self):
        return f"{self.asset.code} - {self.action}"