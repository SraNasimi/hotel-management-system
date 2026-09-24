from .models import FoodItem
from notifications.models import Notification
from users.models import User


def create_expiry_notifications():
    food_items = FoodItem.objects.all()

    managers = User.objects.filter(
        role=User.Role.MANAGER
    )

    for food in food_items:
        if food.is_expiring_soon():

            for manager in managers:

                exists = Notification.objects.filter(
                    recipient=manager,
                    title="Food Expiry Alert",
                    message=f"{food.name} is expiring soon.",
                    notification_type=Notification.NotificationType.GENERAL,
                    is_read=False,
                ).exists()

                if not exists:
                    Notification.objects.create(
                        recipient=manager,
                        title="Food Expiry Alert",
                        message=f"{food.name} is expiring soon.",
                        notification_type=Notification.NotificationType.GENERAL,
                    )