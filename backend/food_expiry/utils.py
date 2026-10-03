from .models import FoodItem
from notifications.models import Notification
from notifications.services import notify_managers
from users.models import User
from hotel_timeline.utils import create_timeline_event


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

        message = f"{food.name} is expiring soon."

        notification_created = False

        for user in recipients:
            exists = Notification.objects.filter(
                recipient=user,
                title="Food Expiry Alert",
                message=message,
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).exists()

            if not exists:
                Notification.objects.create(
                    recipient=user,
                    title="Food Expiry Alert",
                    message=message,
                    notification_type=Notification.NotificationType.FOOD_EXPIRY,
                )
                notification_created = True

        if notification_created:
            create_timeline_event(
                title="Food Expiry Alert",
                description=message,
                event_type="FOOD_EXPIRY",
            )