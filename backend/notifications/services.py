from .models import Notification
from users.models import User


def notify_managers(title, message, notification_type):
    managers = User.objects.filter(
        role=User.Role.MANAGER
    )

    for manager in managers:
        Notification.objects.create(
            recipient=manager,
            title=title,
            message=message,
            notification_type=notification_type,
        )
    
def notify_housekeeping(title, message, notification_type):
    housekeeping_users = User.objects.filter(
        role=User.Role.HOUSEKEEPING
    )

    for user in housekeeping_users:
        Notification.objects.create(
            recipient=user,
            title=title,
            message=message,
            notification_type=notification_type,
        )

def notify_managers_and_reception(title, message, notification_type):
    users = User.objects.filter(
        role__in=[
            User.Role.MANAGER,
            User.Role.RECEPTION,
        ]
    )

    for user in users:
        Notification.objects.create(
            recipient=user,
            title=title,
            message=message,
            notification_type=notification_type,
        )

def notify_user(title, message, notification_type, user):
    Notification.objects.create(
        recipient=user,
        title=title,
        message=message,
        notification_type=notification_type,
    )

def notify_managers_and_inventory(title, message, notification_type):
    users = User.objects.filter(
        role__in=[
            User.Role.MANAGER,
            User.Role.INVENTORY,
        ]
    )

    for user in users:
        Notification.objects.create(
            recipient=user,
            title=title,
            message=message,
            notification_type=notification_type,
        )