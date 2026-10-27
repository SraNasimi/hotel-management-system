
from django.utils import timezone

from .models import FoodStock
from notifications.models import Notification
from users.models import User
from hotel_timeline.utils import create_timeline_event


def create_expiry_notifications():
    today = timezone.now().date()

    recipients = User.objects.filter(
        role__in=[
            User.Role.MANAGER,
            User.Role.INVENTORY,
        ],
        is_active=True,
    )

    for stock in FoodStock.objects.select_related(
        "item",
        "item__food",
    ).all():
        if not stock.is_expiring_soon():
            continue

        message = f"{stock.item.food.name} is expiring soon."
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