from .models import FoodItem
from notifications.models import Notification
from users.models import User


def create_expiry_notifications():
    food_items = FoodItem.objects.all()

    recipients = User.objects.filter(
        role__in=[
            User.Role.MANAGER,
            User.Role.INVENTORY,
        ],
        is_active=True,
    )

    for food in food_items:
        if not food.is_expiring_soon():
            continue

        for user in recipients:

            exists = Notification.objects.filter(
                recipient=user,
                title="Food Expiry Alert",
                message=f"{food.name} is expiring soon.",
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).exists()

            if not exists:
                Notification.objects.create(
                    recipient=user,
                    title="Food Expiry Alert",
                    message=f"{food.name} is expiring soon.",
                    notification_type=Notification.NotificationType.FOOD_EXPIRY,
                )