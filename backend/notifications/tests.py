
from datetime import timedelta
from unittest.mock import patch

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from users.models import User
from .models import Notification
from .services import (
    notify_managers,
    notify_housekeeping,
    notify_managers_and_reception,
    notify_user,
    notify_managers_and_inventory,
)


class NotificationModelTests(TestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

    # بررسی ایجاد نوتیفیکیشن با مقادیر پیش‌فرض
    def test_notification_default_values(self):
        notification = Notification.objects.create(
            recipient=self.manager,
            title="Test notification",
            message="Test message",
        )

        self.assertEqual(
            notification.notification_type,
            Notification.NotificationType.GENERAL,
        )
        self.assertFalse(notification.is_read)

    # بررسی نمایش عنوان نوتیفیکیشن به‌صورت رشته
    def test_notification_string_representation(self):
        notification = Notification.objects.create(
            recipient=self.manager,
            title="Low stock alert",
            message="Stock is low",
        )

        self.assertEqual(str(notification), "Low stock alert")

    # بررسی امکان ایجاد نوتیفیکیشن با انواع معتبر
    def test_notification_types(self):
        for notification_type, _ in Notification.NotificationType.choices:
            with self.subTest(notification_type=notification_type):
                notification = Notification.objects.create(
                    recipient=self.manager,
                    title=f"Test {notification_type}",
                    message="Test message",
                    notification_type=notification_type,
                )
                self.assertEqual(
                    notification.notification_type,
                    notification_type,
                )

    # بررسی حذف نوتیفیکیشن‌های کاربر پس از حذف خود کاربر
    def test_notifications_deleted_with_recipient(self):
        Notification.objects.create(
            recipient=self.manager,
            title="Test",
            message="Test message",
        )

        self.manager.delete()

        self.assertEqual(Notification.objects.count(), 0)


class NotificationServiceTests(TestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.reception = User.objects.create_user(
            username="reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        self.housekeeping = User.objects.create_user(
            username="housekeeping",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )
        self.inventory = User.objects.create_user(
            username="inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )
        self.maintenance = User.objects.create_user(
            username="maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )

    # بررسی ارسال نوتیفیکیشن به تمام مدیران
    def test_notify_managers(self):
        second_manager = User.objects.create_user(
            username="manager2",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        notify_managers(
            "Alert",
            "Manager alert",
            Notification.NotificationType.GENERAL,
        )

        notifications = Notification.objects.filter(title="Alert")

        self.assertEqual(notifications.count(), 2)
        self.assertSetEqual(
            set(notifications.values_list("recipient_id", flat=True)),
            {self.manager.id, second_manager.id},
        )

    # بررسی بازگشت تمام اعلان‌ها در صورت بروز خطا هنگام ثبت گروهی
    def test_notify_managers_rolls_back_if_bulk_creation_fails(self):
        User.objects.create_user(
            username="manager2",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        original_bulk_create = Notification.objects.bulk_create

        def bulk_create_then_fail(notifications, *args, **kwargs):
            original_bulk_create(notifications, *args, **kwargs)
            raise RuntimeError("Notification creation failed.")

        with patch(
            "notifications.services.Notification.objects.bulk_create",
            side_effect=bulk_create_then_fail,
        ):
            with self.assertRaises(RuntimeError):
                notify_managers(
                    "Alert",
                    "Manager alert",
                    Notification.NotificationType.GENERAL,
                )

        self.assertEqual(Notification.objects.count(), 0)

    # بررسی ارسال نوتیفیکیشن فقط به کارکنان خانه‌داری
    def test_notify_housekeeping(self):
        notify_housekeeping(
            "Cleaning task",
            "Room needs cleaning",
            Notification.NotificationType.HOUSEKEEPING,
        )

        self.assertEqual(
            Notification.objects.filter(
                recipient=self.housekeeping
            ).count(),
            1,
        )
        self.assertFalse(
            Notification.objects.filter(
                recipient=self.manager,
                title="Cleaning task",
            ).exists()
        )

    # بررسی ارسال نوتیفیکیشن به مدیران و پذیرش
    def test_notify_managers_and_reception(self):
        notify_managers_and_reception(
            "Reservation",
            "Reservation update",
            Notification.NotificationType.GENERAL,
        )

        self.assertEqual(
            Notification.objects.filter(title="Reservation").count(),
            2,
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                title="Reservation",
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.reception,
                title="Reservation",
            ).exists()
        )

    # بررسی ارسال نوتیفیکیشن به یک کاربر مشخص
    def test_notify_user(self):
        notify_user(
            "Personal alert",
            "This is for one user",
            Notification.NotificationType.GENERAL,
            self.maintenance,
        )

        self.assertEqual(Notification.objects.count(), 1)
        self.assertEqual(
            Notification.objects.get().recipient,
            self.maintenance,
        )

        # بررسی ارسال نشدن اعلان به کاربر غیرفعال
    def test_notify_user_does_not_notify_inactive_user(self):
        inactive_user = User.objects.create_user(
            username="inactive_maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
            is_active=False,
        )

        notify_user(
            "Personal alert",
            "This is for an inactive user",
            Notification.NotificationType.GENERAL,
            inactive_user,
        )

        self.assertFalse(
            Notification.objects.filter(
                recipient=inactive_user,
            ).exists()
        )

    # بررسی ارسال نوتیفیکیشن به مدیران و کارکنان انبار
    def test_notify_managers_and_inventory(self):
        notify_managers_and_inventory(
            "Stock alert",
            "Inventory needs attention",
            Notification.NotificationType.LOW_STOCK,
        )

        self.assertEqual(
            Notification.objects.filter(title="Stock alert").count(),
            2,
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                title="Stock alert",
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.inventory,
                title="Stock alert",
            ).exists()
        )

    # بررسی اینکه سرویس مدیران به کاربران سایر نقش‌ها نوتیفیکیشن نمی‌دهد
    def test_notify_managers_excludes_other_roles(self):
        notify_managers(
            "Manager only",
            "Manager message",
            Notification.NotificationType.GENERAL,
        )

        self.assertFalse(
            Notification.objects.filter(
                recipient=self.reception,
                title="Manager only",
            ).exists()
        )
        self.assertFalse(
            Notification.objects.filter(
                recipient=self.inventory,
                title="Manager only",
            ).exists()
        )

        # بررسی ارسال نشدن اعلان به مدیر غیرفعال
    def test_notify_managers_excludes_inactive_managers(self):
        inactive_manager = User.objects.create_user(
            username="inactive_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
            is_active=False,
        )

        notify_managers(
            "Manager alert",
            "Important message",
            Notification.NotificationType.GENERAL,
        )

        self.assertFalse(
            Notification.objects.filter(
                recipient=inactive_manager,
            ).exists()
        )

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
            ).exists()
        )

    # بررسی ارسال نشدن اعلان به کارمند خانه‌داری غیرفعال
    def test_notify_housekeeping_excludes_inactive_employees(self):
        inactive_employee = User.objects.create_user(
            username="inactive_housekeeping",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
            is_active=False,
        )

        notify_housekeeping(
            "Cleaning task",
            "Room needs cleaning",
            Notification.NotificationType.HOUSEKEEPING,
        )

        self.assertFalse(
            Notification.objects.filter(
                recipient=inactive_employee,
            ).exists()
        )

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.housekeeping,
            ).exists()
        )


class NotificationAPITests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.other_user = User.objects.create_user(
            username="reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        self.notification = Notification.objects.create(
            recipient=self.manager,
            title="Test notification",
            message="Test message",
        )

        self.list_url = reverse("notification-list")
        self.detail_url = reverse(
            "notification-detail",
            kwargs={"pk": self.notification.pk},
        )
        self.unread_count_url = reverse("notification-unread-count")
        self.mark_all_read_url = reverse(
            "notification-mark-all-as-read"
        )
        self.mark_read_url = reverse(
            "notification-mark-as-read",
            kwargs={"pk": self.notification.pk},
        )

    # بررسی جلوگیری از دسترسی کاربران ناشناس به فهرست نوتیفیکیشن‌ها
    def test_unauthenticated_user_cannot_list_notifications(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی جلوگیری از دسترسی کاربران ناشناس به شمارش نوتیفیکیشن‌ها
    def test_unauthenticated_user_cannot_get_unread_count(self):
        response = self.client.get(self.unread_count_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی نمایش فقط نوتیفیکیشن‌های متعلق به کاربر واردشده
    def test_user_sees_only_own_notifications(self):
        Notification.objects.create(
            recipient=self.other_user,
            title="Other user's notification",
            message="Private message",
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        results = response.data["results"]
        self.assertEqual(len(results), 1)
        self.assertEqual(
            results[0]["id"],
            self.notification.id,
        )

    # بررسی نمایش جزئیات نوتیفیکیشن متعلق به کاربر
    def test_user_can_retrieve_own_notification(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["id"],
            self.notification.id,
        )

    # بررسی جلوگیری از مشاهده نوتیفیکیشن متعلق به کاربر دیگر
    def test_user_cannot_retrieve_another_users_notification(self):
        self.client.force_authenticate(user=self.other_user)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # بررسی شمارش صحیح نوتیفیکیشن‌های خوانده‌نشده
    def test_unread_count(self):
        Notification.objects.create(
            recipient=self.manager,
            title="Second notification",
            message="Unread",
        )
        Notification.objects.create(
            recipient=self.manager,
            title="Read notification",
            message="Already read",
            is_read=True,
        )
        Notification.objects.create(
            recipient=self.other_user,
            title="Other notification",
            message="Other user",
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.unread_count_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 2)

    # بررسی علامت‌گذاری یک نوتیفیکیشن به‌عنوان خوانده‌شده
    def test_mark_notification_as_read(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.mark_read_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.notification.refresh_from_db()
        self.assertTrue(self.notification.is_read)
        self.assertTrue(response.data["is_read"])

    # بررسی اینکه علامت‌گذاری دوباره نوتیفیکیشن خوانده‌شده خطا ایجاد نمی‌کند
    def test_mark_already_read_notification(self):
        self.notification.is_read = True
        self.notification.save(update_fields=["is_read"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.mark_read_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.notification.refresh_from_db()
        self.assertTrue(self.notification.is_read)

    # بررسی اینکه علامت‌گذاری همه نوتیفیکیشن‌ها، موارد خوانده‌شده قبلی را حفظ می‌کند
    def test_mark_all_read_preserves_already_read_notifications(self):
        read_notification = Notification.objects.create(
            recipient=self.manager,
            title="Already read",
            message="Read notification",
            is_read=True,
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(self.mark_all_read_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        read_notification.refresh_from_db()
        self.assertTrue(read_notification.is_read)

    # بررسی موفقیت عملیات علامت‌گذاری همه در صورت نبود نوتیفیکیشن خوانده‌نشده
    def test_mark_all_read_with_no_unread_notifications(self):
        self.notification.is_read = True
        self.notification.save(update_fields=["is_read"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.mark_all_read_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["detail"],
            "All notifications marked as read.",
        )

    # بررسی اینکه کاربر نمی‌تواند نوتیفیکیشن شخص دیگری را بخوانده علامت بزند
    def test_cannot_mark_another_users_notification_as_read(self):
        self.client.force_authenticate(user=self.other_user)

        response = self.client.post(self.mark_read_url)

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

        self.notification.refresh_from_db()
        self.assertFalse(self.notification.is_read)

    # بررسی علامت‌گذاری همه نوتیفیکیشن‌های خوانده‌نشده کاربر
    def test_mark_all_notifications_as_read(self):
        second_notification = Notification.objects.create(
            recipient=self.manager,
            title="Second notification",
            message="Unread",
        )
        other_notification = Notification.objects.create(
            recipient=self.other_user,
            title="Other notification",
            message="Must remain unread",
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(self.mark_all_read_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["detail"],
            "All notifications marked as read.",
        )

        self.notification.refresh_from_db()
        second_notification.refresh_from_db()
        other_notification.refresh_from_db()

        self.assertTrue(self.notification.is_read)
        self.assertTrue(second_notification.is_read)
        self.assertFalse(other_notification.is_read)

    # بررسی اینکه درخواست خواندن همه نوتیفیکیشن‌ها شمارش خوانده‌نشده‌ها را صفر می‌کند
    def test_unread_count_becomes_zero_after_mark_all_read(self):
        Notification.objects.create(
            recipient=self.manager,
            title="Another unread notification",
            message="Unread",
        )

        self.client.force_authenticate(user=self.manager)
        self.client.post(self.mark_all_read_url)

        response = self.client.get(self.unread_count_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["count"], 0)

    # بررسی جلوگیری از تغییر نوتیفیکیشن از طریق درخواست PUT
    def test_notification_cannot_be_updated_with_put(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.put(
            self.detail_url,
            {
                "title": "Changed title",
                "message": "Changed message",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی جلوگیری از حذف نوتیفیکیشن از طریق API
    def test_notification_cannot_be_deleted(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.assertTrue(
            Notification.objects.filter(
                pk=self.notification.pk
            ).exists()
        )

    # بررسی مرتب‌سازی نوتیفیکیشن‌ها از جدیدترین به قدیمی‌ترین
    def test_notifications_are_ordered_newest_first(self):
        older = Notification.objects.create(
            recipient=self.manager,
            title="Older notification",
            message="Older",
        )
        newer = Notification.objects.create(
            recipient=self.manager,
            title="Newer notification",
            message="Newer",
        )

        base_time = timezone.now()

        Notification.objects.filter(pk=older.pk).update(
            created_at=base_time - timedelta(days=2)
        )
        Notification.objects.filter(pk=newer.pk).update(
            created_at=base_time - timedelta(days=1)
        )
        Notification.objects.filter(
            pk=self.notification.pk
        ).update(
            created_at=base_time
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        ids = [item["id"] for item in response.data["results"]]

        self.assertEqual(
            ids[:3],
            [self.notification.id, newer.id, older.id],
        )

    # بررسی محدود بودن فهرست هر صفحه به ده نوتیفیکیشن
    def test_notification_list_page_size_is_ten(self):
        for index in range(12):
            Notification.objects.create(
                recipient=self.manager,
                title=f"Notification {index}",
                message="Test message",
            )

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 10)
        self.assertIsNotNone(response.data["next"])

    # بررسی اینکه درخواست GET برای علامت‌گذاری نوتیفیکیشن مجاز نیست
    def test_mark_as_read_requires_post(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.mark_read_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی اینکه درخواست POST برای شمارش خوانده‌نشده‌ها مجاز نیست
    def test_unread_count_requires_get(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.unread_count_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # بررسی جلوگیری از دسترسی کاربر ناشناس به جزئیات اعلان
    def test_unauthenticated_user_cannot_retrieve_notification(self):
        response = self.client.get(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی جلوگیری از علامت‌گذاری اعلان توسط کاربر ناشناس
    def test_unauthenticated_user_cannot_mark_notification_as_read(self):
        response = self.client.post(self.mark_read_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.notification.refresh_from_db()
        self.assertFalse(self.notification.is_read)

    # بررسی جلوگیری از علامت‌گذاری همه اعلان‌ها توسط کاربر ناشناس
    def test_unauthenticated_user_cannot_mark_all_notifications_as_read(self):
        response = self.client.post(self.mark_all_read_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.notification.refresh_from_db()
        self.assertFalse(self.notification.is_read)

    # بررسی اینکه کارکنان خانه‌داری می‌توانند فقط اعلان‌های خودشان را مشاهده کنند
    def test_housekeeping_can_only_view_own_notifications(self):
        housekeeping = User.objects.create_user(
            username="housekeeping",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )

        self.client.force_authenticate(user=housekeeping)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 0)

    # بررسی اینکه عملیات گروهی اعلان‌های خوانده‌نشده سایر کاربران را تغییر نمی‌دهد
    def test_mark_all_read_does_not_affect_other_users_unread_notifications(self):
        other_notification = Notification.objects.create(
            recipient=self.other_user,
            title="Other unread notification",
            message="Must remain unread",
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(self.mark_all_read_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        other_notification.refresh_from_db()
        self.assertFalse(other_notification.is_read)

    # بررسی اینکه کارکنان تعمیرات نمی‌توانند اعلان متعلق به مدیر را علامت‌گذاری کنند
    def test_maintenance_cannot_mark_manager_notification_as_read(self):
        maintenance = User.objects.create_user(
            username="maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )

        self.client.force_authenticate(user=maintenance)

        response = self.client.post(self.mark_read_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.notification.refresh_from_db()
        self.assertFalse(self.notification.is_read)

    # بررسی اینکه اعلان در زمان یکسان، بر اساس شناسه از جدیدترین به قدیمی‌ترین مرتب می‌شود
    def test_notifications_with_same_created_at_are_ordered_by_id_descending(self):
        first = Notification.objects.create(
            recipient=self.manager,
            title="First notification",
            message="First message",
        )
        second = Notification.objects.create(
            recipient=self.manager,
            title="Second notification",
            message="Second message",
        )

        same_time = timezone.now()

        Notification.objects.filter(
            pk__in=[first.pk, second.pk, self.notification.pk]
        ).update(created_at=same_time)

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        ids = [item["id"] for item in response.data["results"]]

        self.assertEqual(
            ids[:3],
            sorted(
                [first.id, second.id, self.notification.id],
                reverse=True,
            ),
        )

    # بررسی اینکه کاربر نمی‌تواند اندازه صفحه‌بندی را از طریق پارامتر درخواست تغییر دهد
    def test_notification_page_size_cannot_be_changed_by_query_parameter(self):
        for index in range(12):
            Notification.objects.create(
                recipient=self.manager,
                title=f"Notification {index}",
                message="Test message",
            )

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(
            self.list_url,
            {"page_size": 2},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 10)

    # بررسی ارسال نشدن اعلان به کاربران غیرفعال پذیرش و انبار
    def test_group_services_exclude_inactive_reception_and_inventory_users(self):
        inactive_reception = User.objects.create_user(
            username="inactive_reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
            is_active=False,
        )
        inactive_inventory = User.objects.create_user(
            username="inactive_inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
            is_active=False,
        )

        notify_managers_and_reception(
            "Reception alert",
            "Test message",
            Notification.NotificationType.GENERAL,
        )

        notify_managers_and_inventory(
            "Inventory alert",
            "Test message",
            Notification.NotificationType.LOW_STOCK,
        )

        self.assertFalse(
            Notification.objects.filter(
                recipient=inactive_reception,
            ).exists()
        )
        self.assertFalse(
            Notification.objects.filter(
                recipient=inactive_inventory,
            ).exists()
        )

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                title="Reception alert",
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                title="Inventory alert",
            ).exists()
        )
