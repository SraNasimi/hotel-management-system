from datetime import timedelta
from decimal import Decimal

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from users.models import User
from inventory.models import InventoryItem, StockMovement
from purchasing.models import PurchaseRequest
from notifications.models import Notification
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.db import close_old_connections
from django.test import TransactionTestCase


class PurchaseRequestModelTests(TestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.inventory_user = User.objects.create_user(
            username="inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )
        self.item = InventoryItem.objects.create(
            name="Shampoo",
            category="Cleaning",
            quantity=Decimal("10.00"),
            minimum_quantity=Decimal("2.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=100,
        )

    # بررسی مقادیر پیش‌فرض درخواست خرید
    def test_default_values(self):
        purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
        )

        self.assertEqual(purchase.status, PurchaseRequest.Status.PENDING)
        self.assertEqual(purchase.priority, PurchaseRequest.Priority.MEDIUM)
        self.assertIsNone(purchase.approved_at)
        self.assertIsNone(purchase.completed_at)

    # بررسی نمایش درخواست خرید به‌صورت رشته
    def test_string_representation(self):
        purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
        )

        self.assertEqual(str(purchase), "Shampoo - 5.00")

    # بررسی جلوگیری از ثبت مقدار صفر برای درخواست خرید
    def test_zero_quantity_is_invalid(self):
        purchase = PurchaseRequest(
            item=self.item,
            quantity=Decimal("0.00"),
            requested_by=self.inventory_user,
        )

        with self.assertRaises(Exception):
            purchase.full_clean()

    # بررسی جلوگیری از ثبت مقدار منفی برای درخواست خرید
    def test_negative_quantity_is_invalid(self):
        purchase = PurchaseRequest(
            item=self.item,
            quantity=Decimal("-1.00"),
            requested_by=self.inventory_user,
        )

        with self.assertRaises(Exception):
            purchase.full_clean()

    # بررسی ایجاد اعلان برای مدیر هنگام ثبت درخواست جدید
    def test_creating_pending_request_notifies_managers(self):
        purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
        )

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                title="New Purchase Request",
                notification_type=Notification.NotificationType.GENERAL,
            ).exists()
        )

    # بررسی بازگشت ایجاد درخواست خرید در صورت شکست ارسال اعلان
    @patch(
        "purchasing.models.notify_managers",
        side_effect=RuntimeError("Notification failed."),
    )
    def test_pending_request_rolls_back_if_notification_fails(self, notify):
        with self.assertRaises(RuntimeError):
            PurchaseRequest.objects.create(
                item=self.item,
                quantity=Decimal("5.00"),
                requested_by=self.inventory_user,
            )

        self.assertEqual(PurchaseRequest.objects.count(), 0)
        notify.assert_called_once()

    # بررسی ثبت زمان تأیید درخواست خرید
    def test_approve_request_sets_status_and_timestamp(self):
        purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
        )

        purchase.approve_request()
        purchase.refresh_from_db()

        self.assertEqual(purchase.status, PurchaseRequest.Status.APPROVED)
        self.assertIsNotNone(purchase.approved_at)

    # بررسی تکمیل خرید و افزایش موجودی انبار
    def test_complete_purchase_increases_inventory(self):
        purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
            status=PurchaseRequest.Status.APPROVED,
        )

        purchase.complete_purchase(actor=self.manager)
        purchase.refresh_from_db()
        self.item.refresh_from_db()

        self.assertEqual(purchase.status, PurchaseRequest.Status.COMPLETED)
        self.assertIsNotNone(purchase.completed_at)
        self.assertEqual(self.item.quantity, Decimal("15.00"))

    # بررسی ایجاد گردش ورود انبار پس از تکمیل خرید
    def test_complete_purchase_creates_stock_movement(self):
        purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
            status=PurchaseRequest.Status.APPROVED,
        )

        previous_count = StockMovement.objects.count()
        purchase.complete_purchase(actor=self.manager)

        self.assertEqual(
            StockMovement.objects.count(),
            previous_count + 1,
        )

        movement = StockMovement.objects.latest("id")
        self.assertEqual(movement.item, self.item)
        self.assertEqual(
            movement.movement_type,
            StockMovement.MovementType.IN,
        )
        self.assertEqual(movement.quantity, Decimal("5.00"))

    # بررسی اینکه خرید تأییدنشده از طریق مدل تکمیل نمی‌شود
    def test_unapproved_purchase_does_not_change_inventory(self):
        purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
        )

        purchase.complete_purchase(actor=self.manager)
        purchase.refresh_from_db()
        self.item.refresh_from_db()

        self.assertEqual(purchase.status, PurchaseRequest.Status.PENDING)
        self.assertEqual(self.item.quantity, Decimal("10.00"))
        self.assertIsNone(purchase.completed_at)

    # بررسی حفظ درخواست خرید پس از حذف کاربر درخواست‌دهنده
    def test_deleting_requester_preserves_purchase_request(self):
        purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
        )
        purchase_id = purchase.id

        self.inventory_user.delete()

        purchase.refresh_from_db()
        self.assertEqual(purchase.id, purchase_id)
        self.assertIsNone(purchase.requested_by)


class PurchaseRequestAPITests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.inventory_user = User.objects.create_user(
            username="inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )
        self.housekeeping = User.objects.create_user(
            username="housekeeping",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )
        self.reception = User.objects.create_user(
            username="reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        self.maintenance = User.objects.create_user(
            username="maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )

        self.item = InventoryItem.objects.create(
            name="Shampoo",
            category="Cleaning",
            quantity=Decimal("10.00"),
            minimum_quantity=Decimal("2.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=100,
        )

        self.purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
        )

        self.list_url = reverse("purchase-list")
        self.detail_url = reverse(
            "purchase-detail",
            kwargs={"pk": self.purchase.pk},
        )
        self.approve_url = reverse(
            "purchase-approve",
            kwargs={"pk": self.purchase.pk},
        )
        self.reject_url = reverse(
            "purchase-reject",
            kwargs={"pk": self.purchase.pk},
        )
        self.complete_url = reverse(
            "purchase-complete",
            kwargs={"pk": self.purchase.pk},
        )

    # بررسی جلوگیری از دسترسی کاربر ناشناس به درخواست‌های خرید
    def test_anonymous_user_cannot_list_purchases(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی امکان مشاهده درخواست‌های خرید توسط مدیر
    def test_manager_can_list_purchases(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    # بررسی امکان مشاهده درخواست‌های خرید توسط انباردار
    def test_inventory_user_can_list_purchases(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    # بررسی جلوگیری از مشاهده درخواست‌های خرید توسط پذیرش
    def test_reception_cannot_list_purchases(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از مشاهده درخواست‌های خرید توسط خانه‌داری
    def test_housekeeping_cannot_list_purchases(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از مشاهده فهرست درخواست‌های خرید توسط نیروی تعمیرات
    def test_maintenance_cannot_list_purchases(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از مشاهده جزئیات درخواست خرید توسط نیروی تعمیرات
    def test_maintenance_cannot_retrieve_purchase(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از ایجاد درخواست خرید توسط نیروی تعمیرات
    def test_maintenance_cannot_create_purchase(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "quantity": "3.00",
                "reason": "Unauthorized request",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از ویرایش درخواست خرید توسط نیروی تعمیرات
    def test_maintenance_cannot_edit_purchase(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.patch(
            self.detail_url,
            {"quantity": "8.00"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.purchase.refresh_from_db()
        self.assertEqual(
            self.purchase.quantity,
            Decimal("5.00"),
        )

    # بررسی جلوگیری از حذف درخواست خرید توسط نیروی تعمیرات
    def test_maintenance_cannot_delete_purchase(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertTrue(
            PurchaseRequest.objects.filter(pk=self.purchase.pk).exists()
        )

    # بررسی جلوگیری از تأیید درخواست خرید توسط نیروی تعمیرات
    def test_maintenance_cannot_approve_purchase(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.post(self.approve_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از رد درخواست خرید توسط نیروی تعمیرات
    def test_maintenance_cannot_reject_purchase(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.post(self.reject_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از تکمیل درخواست خرید توسط نیروی تعمیرات
    def test_maintenance_cannot_complete_purchase(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.post(self.complete_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان ایجاد درخواست خرید توسط انباردار
    def test_inventory_user_can_create_purchase(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "quantity": "7.00",
                "requested_by": self.inventory_user.id,
                "priority": PurchaseRequest.Priority.HIGH,
                "reason": "Low stock",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        purchase = PurchaseRequest.objects.get(
            quantity=Decimal("7.00")
        )
        self.assertEqual(purchase.status, PurchaseRequest.Status.PENDING)
        self.assertEqual(purchase.priority, PurchaseRequest.Priority.HIGH)

    # بررسی امکان ایجاد درخواست خرید توسط مدیر
    def test_manager_can_create_purchase(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "quantity": "3.00",
                "requested_by": self.manager.id,
                "reason": "Restocking",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    # بررسی جلوگیری از ثبت درخواست خرید با مقدار صفر از طریق API
    def test_create_purchase_with_zero_quantity_fails(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "quantity": "0.00",
                "requested_by": self.inventory_user.id,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از تغییر وضعیت از طریق ایجاد درخواست
    def test_status_is_read_only_on_create(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "quantity": "2.00",
                "requested_by": self.inventory_user.id,
                "status": PurchaseRequest.Status.COMPLETED,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        purchase = PurchaseRequest.objects.get(
            quantity=Decimal("2.00")
        )
        self.assertEqual(purchase.status, PurchaseRequest.Status.PENDING)

    # بررسی جلوگیری از تأیید درخواست خرید توسط انباردار
    def test_inventory_user_cannot_approve_purchase(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.post(self.approve_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان تأیید درخواست خرید توسط مدیر
    def test_manager_can_approve_purchase(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.approve_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.purchase.refresh_from_db()
        self.assertEqual(
            self.purchase.status,
            PurchaseRequest.Status.APPROVED,
        )
        self.assertIsNotNone(self.purchase.approved_at)

    # بررسی جلوگیری از تأیید مجدد درخواست تأییدشده
    def test_approved_purchase_cannot_be_approved_again(self):
        self.purchase.status = PurchaseRequest.Status.APPROVED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.approve_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی امکان رد درخواست خرید توسط مدیر
    def test_manager_can_reject_purchase(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.reject_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.purchase.refresh_from_db()
        self.assertEqual(
            self.purchase.status,
            PurchaseRequest.Status.REJECTED,
        )

    # بررسی جلوگیری از رد درخواست خرید توسط انباردار
    def test_inventory_user_cannot_reject_purchase(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.post(self.reject_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از رد درخواست خریدی که در وضعیت انتظار نیست
    def test_approved_purchase_cannot_be_rejected(self):
        self.purchase.status = PurchaseRequest.Status.APPROVED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.reject_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از تکمیل درخواست خرید توسط انباردار
    def test_inventory_user_cannot_complete_purchase(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.post(self.complete_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان تکمیل درخواست تأییدشده و افزایش موجودی توسط مدیر
    def test_manager_can_complete_approved_purchase(self):
        self.purchase.status = PurchaseRequest.Status.APPROVED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.complete_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.purchase.refresh_from_db()
        self.item.refresh_from_db()

        self.assertEqual(
            self.purchase.status,
            PurchaseRequest.Status.COMPLETED,
        )
        self.assertIsNotNone(self.purchase.completed_at)
        self.assertEqual(self.item.quantity, Decimal("15.00"))

    # بررسی جلوگیری از تکمیل درخواست خرید در وضعیت انتظار
    def test_pending_purchase_cannot_be_completed(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.complete_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از ویرایش درخواست خرید تأییدشده
    def test_approved_purchase_cannot_be_edited(self):
        self.purchase.status = PurchaseRequest.Status.APPROVED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"quantity": "8.00"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان ویرایش درخواست خرید در انتظار توسط انباردار
    def test_inventory_user_can_edit_pending_purchase(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.patch(
            self.detail_url,
            {"quantity": "8.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.purchase.refresh_from_db()
        self.assertEqual(self.purchase.quantity, Decimal("8.00"))

    def test_manager_cannot_delete_pending_purchase(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
            PurchaseRequest.objects.filter(pk=self.purchase.pk).exists()
        )

    def test_inventory_user_cannot_delete_pending_purchase(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
            PurchaseRequest.objects.filter(pk=self.purchase.pk).exists()
        )

    # بررسی جلوگیری از حذف درخواست خرید تأییدشده
    def test_approved_purchase_cannot_be_deleted(self):
        self.purchase.status = PurchaseRequest.Status.APPROVED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
            PurchaseRequest.objects.filter(pk=self.purchase.pk).exists()
        )

    # بررسی جلوگیری از حذف درخواست خرید تکمیل‌شده
    def test_completed_purchase_cannot_be_deleted(self):
        self.purchase.status = PurchaseRequest.Status.COMPLETED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
            PurchaseRequest.objects.filter(pk=self.purchase.pk).exists()
        )

    # بررسی حفظ درخواست ردشده در تاریخچه تا زمان حذف مجاز
    def test_rejected_purchase_remains_in_database(self):
        self.purchase.status = PurchaseRequest.Status.REJECTED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["status"],
            PurchaseRequest.Status.REJECTED,
        )

    # بررسی مرتب‌سازی درخواست‌های خرید از جدیدترین به قدیمی‌ترین
    def test_purchases_are_ordered_newest_first(self):
        older = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("2.00"),
            requested_by=self.inventory_user,
        )
        newer = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("3.00"),
            requested_by=self.inventory_user,
        )

        base_time = timezone.now()

        PurchaseRequest.objects.filter(pk=older.pk).update(
            created_at=base_time - timedelta(days=2)
        )
        PurchaseRequest.objects.filter(pk=newer.pk).update(
            created_at=base_time - timedelta(days=1)
        )
        PurchaseRequest.objects.filter(pk=self.purchase.pk).update(
            created_at=base_time
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        ids = [item["id"] for item in response.data]

        self.assertEqual(
            ids[:3],
            [
                self.purchase.id,
                newer.id,
                older.id,
            ],
        )

    # بررسی امکان ویرایش درخواست خرید در انتظار توسط مدیر
    def test_manager_can_edit_pending_purchase(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"quantity": "8.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.purchase.refresh_from_db()

        self.assertEqual(
            self.purchase.quantity,
            Decimal("8.00"),
        )
        self.assertEqual(
            self.purchase.status,
            PurchaseRequest.Status.PENDING,
        )

    # بررسی ایجاد دو رویداد تایم‌لاین پس از تکمیل خرید
    def test_complete_purchase_creates_timeline_event(self):
        from hotel_timeline.models import TimelineEvent

        self.purchase.status = PurchaseRequest.Status.APPROVED
        self.purchase.save(update_fields=["status"])

        previous_event_ids = set(
            TimelineEvent.objects.values_list("id", flat=True)
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.complete_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        new_events = TimelineEvent.objects.exclude(
            id__in=previous_event_ids
        )

        self.assertEqual(new_events.count(), 2)

        self.assertTrue(
            new_events.filter(
                title="Inventory Movement",
                event_type="INVENTORY",
            ).exists()
        )

        self.assertTrue(
            new_events.filter(
                title="Purchase Completed",
                event_type="PURCHASE",
            ).exists()
        )

    # بررسی ثبت درخواست خرید به نام کاربر احراز هویت‌شده
    def test_requested_by_is_set_to_authenticated_user_on_create(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "quantity": "5.00",
                "priority": "HIGH",
                "requested_by": self.manager.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        purchase = PurchaseRequest.objects.get(id=response.data["id"])
        self.assertEqual(purchase.requested_by, self.inventory_user)

    # بررسی جلوگیری از تغییر درخواست‌کننده هنگام ویرایش درخواست خرید
    def test_requested_by_cannot_be_changed_on_update(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.patch(
            self.detail_url,
            {
                "requested_by": self.manager.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.purchase.refresh_from_db()
        self.assertEqual(self.purchase.requested_by, self.inventory_user)

        # بررسی بازگشت تمام تغییرات در صورت شکست ثبت رویداد تکمیل خرید
    def test_complete_purchase_rolls_back_if_timeline_creation_fails(self):
        self.client.force_authenticate(user=self.manager)

        self.purchase.status = PurchaseRequest.Status.APPROVED
        self.purchase.save(update_fields=["status"])

        original_quantity = self.item.quantity
        original_movement_count = StockMovement.objects.filter(
            item=self.item
        ).count()

        with patch(
            "purchasing.models.create_timeline_event",
            side_effect=RuntimeError("Timeline creation failed"),
        ):
            with self.assertRaises(RuntimeError):
                self.client.post(self.complete_url, format="json")

        self.item.refresh_from_db()
        self.purchase.refresh_from_db()

        self.assertEqual(self.item.quantity, original_quantity)
        self.assertEqual(
            self.purchase.status,
            PurchaseRequest.Status.APPROVED,
        )
        self.assertIsNone(self.purchase.completed_at)

        self.assertEqual(
            StockMovement.objects.filter(item=self.item).count(),
            original_movement_count,
        )

        # بررسی جلوگیری از ثبت درخواست خرید با مقدار منفی از طریق API
    def test_create_purchase_with_negative_quantity_fails(self):
        self.client.force_authenticate(user=self.inventory_user)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "quantity": "-1.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )


     # بررسی بازگشت ثبت درخواست خرید در صورت شکست ارسال اعلان
    @patch(
        "purchasing.models.notify_managers",
        side_effect=RuntimeError("Notification error"),
    )
    def test_create_purchase_rolls_back_if_notification_fails(
        self,
        mock_notify,
    ):
        self.client.force_authenticate(user=self.inventory_user)
        self.client.raise_request_exception = False

        previous_count = PurchaseRequest.objects.count()

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "quantity": "7.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

        self.assertEqual(
            PurchaseRequest.objects.count(),
            previous_count,
        )

        mock_notify.assert_called_once()

    # بررسی جلوگیری از حذف درخواست خرید ردشده و حفظ سابقه آن
    def test_rejected_purchase_cannot_be_deleted(self):
        self.purchase.status = PurchaseRequest.Status.REJECTED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
            PurchaseRequest.objects.filter(pk=self.purchase.pk).exists()
        )

    # بررسی جلوگیری از تکمیل مجدد درخواست خرید تکمیل‌شده و افزایش دوباره موجودی
    def test_completed_purchase_cannot_be_completed_again(self):
        self.purchase.status = PurchaseRequest.Status.APPROVED
        self.purchase.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        first_response = self.client.post(self.complete_url)

        self.assertEqual(
            first_response.status_code,
            status.HTTP_200_OK,
        )

        self.item.refresh_from_db()
        quantity_after_first_completion = self.item.quantity

        second_response = self.client.post(self.complete_url)

        self.assertEqual(
            second_response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.item.refresh_from_db()
        self.purchase.refresh_from_db()

        self.assertEqual(
            self.item.quantity,
            quantity_after_first_completion,
        )
        self.assertEqual(
            self.purchase.status,
            PurchaseRequest.Status.COMPLETED,
        )

class PurchaseCompletionConcurrencyTests(TransactionTestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="purchase_concurrency_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.inventory_user = User.objects.create_user(
            username="purchase_concurrency_inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.item = InventoryItem.objects.create(
            name="Shampoo",
            category="Bathroom Supplies",
            quantity=Decimal("10.00"),
            minimum_quantity=Decimal("2.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=100,
        )

        self.purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
            status=PurchaseRequest.Status.APPROVED,
        )

    # بررسی جلوگیری از تکمیل هم‌زمان یک درخواست خرید
    def test_concurrent_completion_does_not_add_inventory_twice(self):
        barrier = Barrier(2)

        def complete_purchase():
            close_old_connections()

            try:
                purchase = PurchaseRequest.objects.get(
                    pk=self.purchase.pk
                )
                actor = User.objects.get(pk=self.manager.pk)

                barrier.wait(timeout=15)

                purchase.complete_purchase(actor=actor)

            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(complete_purchase)
                for _ in range(2)
            ]

            for future in futures:
                future.result(timeout=30)

        self.item.refresh_from_db()
        self.purchase.refresh_from_db()

        self.assertEqual(
            self.item.quantity,
            Decimal("15.00"),
        )

        self.assertEqual(
            self.purchase.status,
            PurchaseRequest.Status.COMPLETED,
        )

        self.assertEqual(
            StockMovement.objects.filter(
                item=self.item,
                movement_type=StockMovement.MovementType.IN,
            ).count(),
            1,
        )

class PurchaseApprovalRejectionConcurrencyTests(TransactionTestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="concurrent_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.inventory_user = User.objects.create_user(
            username="concurrent_inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.item = InventoryItem.objects.create(
            name="Concurrent Shampoo",
            category="Cleaning",
            quantity=Decimal("10.00"),
            minimum_quantity=Decimal("2.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=100,
        )

        self.purchase = PurchaseRequest.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            requested_by=self.inventory_user,
        )

        self.approve_url = reverse(
            "purchase-approve",
            kwargs={"pk": self.purchase.pk},
        )
        self.reject_url = reverse(
            "purchase-reject",
            kwargs={"pk": self.purchase.pk},
        )

    # بررسی جلوگیری از تأیید و رد هم‌زمان یک درخواست خرید
    def test_purchase_cannot_be_approved_and_rejected_concurrently(self):
        barrier = Barrier(2)

        manager_id = self.manager.pk

        def send_request(url):
            close_old_connections()

            try:
                manager = User.objects.get(pk=manager_id)

                client = APIClient()
                client.force_authenticate(user=manager)

                barrier.wait(timeout=10)

                response = client.post(url)

                return response.status_code

            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            approve_future = executor.submit(
                send_request,
                self.approve_url,
            )
            reject_future = executor.submit(
                send_request,
                self.reject_url,
            )

            approve_status = approve_future.result()
            reject_status = reject_future.result()

        self.assertCountEqual(
            [approve_status, reject_status],
            [
                status.HTTP_200_OK,
                status.HTTP_400_BAD_REQUEST,
            ],
        )

        self.purchase.refresh_from_db()

        self.assertIn(
            self.purchase.status,
            [
                PurchaseRequest.Status.APPROVED,
                PurchaseRequest.Status.REJECTED,
            ],
        )

    # بررسی جلوگیری از ویرایش درخواست پس از تأیید هم‌زمان آن
    def test_concurrent_update_and_approval_preserve_consistent_state(self):
        barrier = Barrier(2)

        manager_id = self.manager.pk
        inventory_id = self.inventory_user.pk

        def send_update():
            close_old_connections()

            try:
                inventory = User.objects.get(pk=inventory_id)

                client = APIClient()
                client.force_authenticate(user=inventory)

                barrier.wait(timeout=10)

                return client.patch(
                    reverse(
                        "purchase-detail",
                        kwargs={"pk": self.purchase.pk},
                    ),
                    {"quantity": "8.00"},
                    format="json",
                ).status_code

            finally:
                close_old_connections()

        def send_approval():
            close_old_connections()

            try:
                manager = User.objects.get(pk=manager_id)

                client = APIClient()
                client.force_authenticate(user=manager)

                barrier.wait(timeout=10)

                return client.post(self.approve_url).status_code

            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            update_future = executor.submit(send_update)
            approval_future = executor.submit(send_approval)

            update_status = update_future.result(timeout=30)
            approval_status = approval_future.result(timeout=30)

        self.purchase.refresh_from_db()

        self.assertEqual(
            approval_status,
            status.HTTP_200_OK,
        )

        self.assertIn(
            update_status,
            [
                status.HTTP_200_OK,
                status.HTTP_403_FORBIDDEN,
            ],
        )

        self.assertEqual(
            self.purchase.status,
            PurchaseRequest.Status.APPROVED,
        )

        if update_status == status.HTTP_200_OK:
            self.assertEqual(
                self.purchase.quantity,
                Decimal("8.00"),
            )