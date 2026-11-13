from django.db import transaction

from .models import Notification
from users.models import User


# ایجاد اتمیک اعلان برای مجموعه‌ای از کاربران
@transaction.atomic
def _create_notifications(users, title, message, notification_type):
    notifications = [
        Notification(
            recipient=user,
            title=title,
            message=message,
            notification_type=notification_type,
        )
        for user in users
    ]

    Notification.objects.bulk_create(notifications)


# ارسال اعلان به تمام مدیران فعال
def notify_managers(title, message, notification_type):
    managers = User.objects.filter(
        role=User.Role.MANAGER,
        is_active=True,
    )

    _create_notifications(
        managers,
        title,
        message,
        notification_type,
    )


# ارسال اعلان به تمام کارکنان فعال خانه‌داری
def notify_housekeeping(title, message, notification_type):
    housekeeping_users = User.objects.filter(
        role=User.Role.HOUSEKEEPING,
        is_active=True,
    )

    _create_notifications(
        housekeeping_users,
        title,
        message,
        notification_type,
    )


# ارسال اعلان به مدیران و کارکنان فعال پذیرش
def notify_managers_and_reception(title, message, notification_type):
    users = User.objects.filter(
        role__in=[
            User.Role.MANAGER,
            User.Role.RECEPTION,
        ],
        is_active=True,
    )

    _create_notifications(
        users,
        title,
        message,
        notification_type,
    )


# ارسال اعلان به یک کاربر مشخص و فعال
def notify_user(title, message, notification_type, user):
    if not user.is_active:
        return

    _create_notifications(
        [user],
        title,
        message,
        notification_type,
    )


# ارسال اعلان به مدیران و کارکنان فعال انبار
def notify_managers_and_inventory(title, message, notification_type):
    users = User.objects.filter(
        role__in=[
            User.Role.MANAGER,
            User.Role.INVENTORY,
        ],
        is_active=True,
    )

    _create_notifications(
        users,
        title,
        message,
        notification_type,
    )
