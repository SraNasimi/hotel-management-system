from django.db import models
from users.models import User


class Notification(models.Model):

    class NotificationType(models.TextChoices):
        LOW_STOCK = "LOW_STOCK", "Low Stock"
        MAINTENANCE = "MAINTENANCE", "Maintenance"
        HOUSEKEEPING = "HOUSEKEEPING", "Housekeeping"
        FOOD_EXPIRY = "FOOD_EXPIRY", "Food Expiry"
        GENERAL = "GENERAL", "General"

    recipient = models.ForeignKey(
        User,
        on_delete=models.CASCADE,
        related_name="notifications"
    )

    title = models.CharField(max_length=200)

    message = models.TextField()

    notification_type = models.CharField(
        max_length=30,
        choices=NotificationType.choices,
        default=NotificationType.GENERAL
    )

    is_read = models.BooleanField(default=False)

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title