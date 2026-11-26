from decimal import Decimal

from django.core.exceptions import ValidationError
from django.test import TestCase
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APIClient

from users.models import User
from rooms.models import Room
from notifications.models import Notification
from hotel_timeline.models import TimelineEvent

from .models import InventoryItem, StockMovement
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.db import close_old_connections
from django.test import TransactionTestCase


class InventoryItemModelTests(TestCase):
    def setUp(self):
        self.item = InventoryItem.objects.create(
            name="Shampoo",
            category="Bathroom Supplies",
            quantity=Decimal("30.00"),
            minimum_quantity=Decimal("10.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=50000,
        )

    # بررسی مقدارهای پیش‌فرض کالای انبار
    def test_inventory_item_default_values(self):
        item = InventoryItem.objects.create(
            name="Towel",
            category="Linen",
        )

        self.assertEqual(item.quantity, Decimal("0"))
        self.assertEqual(item.minimum_quantity, Decimal("0"))
        self.assertEqual(item.unit, InventoryItem.Unit.PIECE)
        self.assertEqual(item.unit_price, 0)

    # بررسی نمایش نام کالا به‌صورت رشته
    def test_inventory_item_string_representation(self):
        self.assertEqual(str(self.item), "Shampoo")

    # بررسی تشخیص موجودی کمتر از حداقل
    def test_is_low_stock_when_quantity_is_below_minimum(self):
        self.item.quantity = Decimal("5.00")
        self.item.minimum_quantity = Decimal("10.00")

        self.assertTrue(self.item.is_low_stock())

    # بررسی تشخیص موجودی دقیقاً برابر با حداقل
    def test_is_low_stock_when_quantity_equals_minimum(self):
        self.item.quantity = Decimal("10.00")
        self.item.minimum_quantity = Decimal("10.00")

        self.assertTrue(self.item.is_low_stock())

    # بررسی کافی بودن موجودی بیشتر از حداقل
    def test_is_not_low_stock_when_quantity_is_above_minimum(self):
        self.assertFalse(self.item.is_low_stock())

    # بررسی اینکه موجودی صفر به‌عنوان کالای کم‌موجودی شناخته نشود
    def test_is_not_low_stock_when_quantity_is_zero(self):
        self.item.quantity = Decimal("0.00")
        self.item.minimum_quantity = Decimal("10.00")

        self.assertFalse(self.item.is_low_stock())

    # بررسی جلوگیری از ذخیره موجودی منفی با اعتبارسنجی مدل
    def test_negative_quantity_fails_model_validation(self):
        self.item.quantity = Decimal("-1.00")

        with self.assertRaises(ValidationError):
            self.item.full_clean()

    # بررسی جلوگیری از ذخیره حداقل موجودی منفی با اعتبارسنجی مدل
    def test_negative_minimum_quantity_fails_model_validation(self):
        self.item.minimum_quantity = Decimal("-1.00")

        with self.assertRaises(ValidationError):
            self.item.full_clean()


class StockMovementModelTests(TestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="inventory_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.item = InventoryItem.objects.create(
            name="Shampoo",
            category="Bathroom Supplies",
            quantity=Decimal("30.00"),
            minimum_quantity=Decimal("10.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=50000,
        )

    # بررسی افزایش موجودی پس از اعمال ورود کالا
    def test_stock_in_increases_item_quantity(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
        )

        movement.apply_movement(actor=self.manager)

        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, Decimal("35.00"))

    # بررسی جلوگیری از اعمال دوباره یک حرکت ورود کالا
    def test_stock_movement_cannot_be_applied_twice(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
        )

        movement.apply_movement(actor=self.manager)
        movement.apply_movement(actor=self.manager)

        self.item.refresh_from_db()
        movement.refresh_from_db()

        self.assertEqual(self.item.quantity, Decimal("35.00"))
        self.assertIsNotNone(movement.applied_at)

        self.assertEqual(
            TimelineEvent.objects.filter(
                title="Inventory Movement",
            ).count(),
            1,
        )

    # بررسی کاهش موجودی پس از اعمال خروج کالا
    def test_stock_out_decreases_item_quantity(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.OUT,
            quantity=Decimal("5.00"),
        )

        movement.apply_movement(actor=self.manager)

        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, Decimal("25.00"))

    # بررسی ثبت رویداد ورود یا خروج کالا در تایم‌لاین
    def test_applying_movement_creates_timeline_event(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
        )

        movement.apply_movement(actor=self.manager)

        self.assertTrue(
            TimelineEvent.objects.filter(
                title="Inventory Movement",
            ).exists()
        )

    # بررسی ایجاد اعلان برای مدیران هنگام افت موجودی به زیر حداقل
    def test_low_stock_transition_notifies_manager(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.OUT,
            quantity=Decimal("21.00"),
        )

        movement.apply_movement(actor=self.manager)

        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, Decimal("9.00"))

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                title="Low Stock Alert",
            ).exists()
        )

    # بررسی عدم ایجاد اعلان جدید وقتی موجودی از قبل پایین بوده است
    def test_no_new_low_stock_alert_when_item_was_already_low(self):
        self.item.quantity = Decimal("5.00")
        self.item.save()

        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.OUT,
            quantity=Decimal("1.00"),
        )

        movement.apply_movement(actor=self.manager)

        self.assertFalse(
            Notification.objects.filter(
                recipient=self.manager,
                title="Low Stock Alert",
            ).exists()
        )

    # بررسی نمایش اطلاعات حرکت انبار به‌صورت رشته
    def test_stock_movement_string_representation(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
        )

        self.assertEqual(
            str(movement),
            "Shampoo - IN - 5.00",
        )

    # بررسی جلوگیری از خروج بیشتر از موجودی در اعتبارسنجی مدل
    def test_stock_out_cannot_exceed_available_quantity(self):
        movement = StockMovement(
            item=self.item,
            movement_type=StockMovement.MovementType.OUT,
            quantity=Decimal("31.00"),
        )

        with self.assertRaises(ValidationError):
            movement.clean()


class InventoryItemAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="inventory_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.inventory_employee = User.objects.create_user(
            username="inventory_employee",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.reception = User.objects.create_user(
            username="inventory_reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        self.item = InventoryItem.objects.create(
            name="Shampoo",
            category="Bathroom Supplies",
            quantity=Decimal("30.00"),
            minimum_quantity=Decimal("10.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=50000,
        )

        self.list_url = reverse("inventory-item-list")
        self.detail_url = reverse(
            "inventory-item-detail",
            args=[self.item.id],
        )

        self.valid_payload = {
            "name": "Towel",
            "category": "Linen",
            "quantity": "20.00",
            "minimum_quantity": "5.00",
            "unit": "PIECE",
            "unit_price": 100000,
            "description": "White bath towel",
        }

    # بررسی نیاز به ورود برای مشاهده فهرست کالاهای انبار
    def test_unauthenticated_user_cannot_list_inventory_items(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی دسترسی مدیر به فهرست کالاهای انبار
    def test_manager_can_list_inventory_items(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(
            any(item["id"] == self.item.id for item in response.data)
        )

    # بررسی دسترسی کارمند انبار به مشاهده کالاها
    def test_inventory_employee_can_list_inventory_items(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی جلوگیری از مشاهده کالاها توسط کارمند پذیرش
    def test_reception_cannot_list_inventory_items(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی ایجاد کالای جدید توسط مدیر
    def test_manager_can_create_inventory_item(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            self.valid_payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        item = InventoryItem.objects.get(name="Towel")

        self.assertEqual(item.quantity, Decimal("20.00"))

        movement = StockMovement.objects.get(item=item)

        self.assertEqual(
            movement.movement_type,
            StockMovement.MovementType.IN,
        )
        self.assertEqual(movement.quantity, Decimal("20.00"))
        self.assertEqual(movement.description, "Initial stock")

        self.assertTrue(
            TimelineEvent.objects.filter(
                title="Inventory Movement",
            ).exists()
        )

    # بررسی جلوگیری از ایجاد کالا توسط کارمند انبار
    def test_inventory_employee_cannot_create_inventory_item(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.post(
            self.list_url,
            self.valid_payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از تغییر کالا توسط کارمند انبار
    def test_inventory_employee_cannot_update_inventory_item(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.patch(
            self.detail_url,
            {"name": "Changed Shampoo"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از حذف کالا توسط کارمند انبار
    def test_inventory_employee_cannot_delete_inventory_item(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.delete(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی امکان مشاهده جزئیات کالا توسط کارمند انبار
    def test_inventory_employee_can_retrieve_inventory_item(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["name"], "Shampoo")

    # بررسی مرتب‌سازی کالاها از جدیدترین به قدیمی‌ترین
    def test_inventory_items_are_ordered_newest_first(self):
        older_item = InventoryItem.objects.create(
            name="Old Item",
            category="Other",
        )
        newer_item = InventoryItem.objects.create(
            name="New Item",
            category="Other",
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        item_ids = [item["id"] for item in response.data]
        self.assertLess(
            item_ids.index(newer_item.id),
            item_ids.index(older_item.id),
        )

        # بررسی جلوگیری از تغییر مستقیم موجودی کالا از طریق API
    def test_manager_cannot_manually_change_item_quantity(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"quantity": "999.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, Decimal("30.00"))

    # مدیر می‌تواند کالا را بدون موجودی اولیه ثبت کند.
    def test_manager_can_create_inventory_item_with_zero_initial_quantity(self):
        self.client.force_authenticate(user=self.manager)

        payload = {
            **self.valid_payload,
            "name": "Zero Stock Item",
            "quantity": "0.00",
        }

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        item = InventoryItem.objects.get(name="Zero Stock Item")

        self.assertEqual(item.quantity, Decimal("0.00"))
        self.assertFalse(
            StockMovement.objects.filter(item=item).exists()
        )

    # مدیر نباید بتواند کالایی با موجودی اولیه منفی ثبت کند
    def test_manager_cannot_create_inventory_item_with_negative_quantity(self):
        self.client.force_authenticate(user=self.manager)

        payload = {
            **self.valid_payload,
            "quantity": "-5.00",
        }

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        self.assertFalse(
            InventoryItem.objects.filter(name="Towel").exists()
        )

        # بررسی امکان حذف کالایی که سابقه گردش موجودی ندارد
    def test_manager_can_delete_inventory_item_without_stock_movements(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(
            InventoryItem.objects.filter(id=self.item.id).exists()
        )

    # بررسی جلوگیری از حذف کالا دارای سابقه و حفظ تاریخچه گردش موجودی
    def test_manager_cannot_delete_inventory_item_with_stock_movements(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
            description="Test stock history",
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        # اطمینان از باقی ماندن کالا و سابقه گردش آن پس از رد حذف
        self.assertTrue(
            InventoryItem.objects.filter(id=self.item.id).exists()
        )
        self.assertTrue(
            StockMovement.objects.filter(id=movement.id).exists()
        )



class StockMovementAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="movement_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.inventory_employee = User.objects.create_user(
            username="movement_inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.reception = User.objects.create_user(
            username="movement_reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        self.item = InventoryItem.objects.create(
            name="Shampoo",
            category="Bathroom Supplies",
            quantity=Decimal("30.00"),
            minimum_quantity=Decimal("10.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=50000,
        )

        self.list_url = reverse("stock-movement-list")

    # بررسی نیاز به ورود برای مشاهده حرکات انبار
    def test_unauthenticated_user_cannot_list_stock_movements(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی دسترسی مدیر به فهرست حرکات انبار
    def test_manager_can_list_stock_movements(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی دسترسی کارمند انبار به فهرست حرکات انبار
    def test_inventory_employee_can_list_stock_movements(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی دسترسی کارمند انبار به جزئیات گردش موجودی
    def test_inventory_employee_can_retrieve_stock_movement(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
        )

        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.get(
            reverse("stock-movement-detail", args=[movement.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], movement.id)

    # بررسی جلوگیری از ثبت گردش موجودی توسط کاربر ناشناس
    def test_unauthenticated_user_cannot_create_stock_movement(self):
        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "movement_type": "IN",
                "quantity": "5.00",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, Decimal("30.00"))
        self.assertFalse(
            StockMovement.objects.filter(item=self.item).exists()
        )

    # بررسی جلوگیری از دسترسی کارمند پذیرش به حرکات انبار
    def test_reception_cannot_list_stock_movements(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی ثبت ورود کالا و افزایش موجودی از طریق API
    def test_stock_in_api_increases_quantity(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "movement_type": "IN",
                "quantity": "5.00",
                "description": "New shipment",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, Decimal("35.00"))

    # بررسی ثبت خروج کالا و کاهش موجودی از طریق API
    def test_stock_out_api_decreases_quantity(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "movement_type": "OUT",
                "quantity": "5.00",
                "description": "Used by housekeeping",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, Decimal("25.00"))

    # بررسی جلوگیری از خروج کالایی بیشتر از موجودی
    def test_stock_out_api_rejects_quantity_above_available_stock(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "movement_type": "OUT",
                "quantity": "31.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        self.item.refresh_from_db()
        self.assertEqual(self.item.quantity, Decimal("30.00"))

    # بررسی جلوگیری از ثبت مقدار صفر برای حرکت انبار
    def test_stock_movement_rejects_zero_quantity(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "movement_type": "IN",
                "quantity": "0.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی جلوگیری از ثبت مقدار منفی برای حرکت انبار
    def test_stock_movement_rejects_negative_quantity(self):
        self.client.force_authenticate(user=self.inventory_employee)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "movement_type": "IN",
                "quantity": "-2.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی جلوگیری از ایجاد حرکت انبار توسط کارمند پذیرش
    def test_reception_cannot_create_stock_movement(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            self.list_url,
            {
                "item": self.item.id,
                "movement_type": "IN",
                "quantity": "5.00",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از ویرایش حرکت انبار
    def test_stock_movement_cannot_be_updated(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            reverse("stock-movement-detail", args=[movement.id]),
            {"quantity": "2.00"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی جلوگیری از حذف حرکت انبار
    def test_stock_movement_cannot_be_deleted(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(
            reverse("stock-movement-detail", args=[movement.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # بررسی بازگشت کامل عملیات در صورت شکست ایجاد رویداد تایم‌لاین
    @patch(
        "inventory.models.create_timeline_event",
        side_effect=RuntimeError("Timeline creation failed"),
    )
    def test_stock_movement_rolls_back_if_timeline_creation_fails(
        self,
        mock_create_timeline,
    ):
        self.client.force_authenticate(user=self.inventory_employee)

        initial_quantity = self.item.quantity

        with self.assertRaises(RuntimeError):
            self.client.post(
                self.list_url,
                {
                    "item": self.item.id,
                    "movement_type": "OUT",
                    "quantity": "21.00",
                    "description": "Used by housekeeping",
                },
                format="json",
            )

        self.item.refresh_from_db()

        self.assertEqual(self.item.quantity, initial_quantity)

        self.assertFalse(
            StockMovement.objects.filter(
                item=self.item,
            ).exists()
        )

        self.assertFalse(
            TimelineEvent.objects.filter(
                title="Inventory Movement",
            ).exists()
        )

        self.assertFalse(
            Notification.objects.filter(
                recipient=self.manager,
                title="Low Stock Alert",
            ).exists()
        )

    # بررسی بازگشت کامل عملیات در صورت شکست ارسال اعلان کاهش موجودی
    @patch(
        "notifications.services.notify_managers",
        side_effect=RuntimeError("Notification creation failed"),
    )
    def test_stock_movement_rolls_back_if_notification_fails(
        self,
        mock_notify_managers,
    ):
        self.client.force_authenticate(user=self.inventory_employee)

        initial_quantity = self.item.quantity

        with self.assertRaises(RuntimeError):
            self.client.post(
                self.list_url,
                {
                    "item": self.item.id,
                    "movement_type": "OUT",
                    "quantity": "21.00",
                    "description": "Used by housekeeping",
                },
                format="json",
            )

        self.item.refresh_from_db()

        self.assertEqual(self.item.quantity, initial_quantity)

        self.assertFalse(
            StockMovement.objects.filter(
                item=self.item,
            ).exists()
        )

        self.assertFalse(
            TimelineEvent.objects.filter(
                title="Inventory Movement",
            ).exists()
        )

        self.assertFalse(
            Notification.objects.filter(
                recipient=self.manager,
                title="Low Stock Alert",
            ).exists()
        )

class StockMovementConcurrencyTests(TransactionTestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="concurrency_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.inventory_employee = User.objects.create_user(
            username="concurrency_inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.item = InventoryItem.objects.create(
            name="Shampoo",
            category="Bathroom Supplies",
            quantity=Decimal("30.00"),
            minimum_quantity=Decimal("10.00"),
            unit=InventoryItem.Unit.PIECE,
            unit_price=50000,
        )

        self.list_url = reverse("stock-movement-list")

    # بررسی جلوگیری از خروج هم‌زمان بیش از موجودی کالا
    def test_concurrent_stock_out_requests_cannot_overdraw_inventory(self):
        barrier = Barrier(2)

        def create_stock_out_request():
            close_old_connections()

            try:
                client = APIClient()
                client.force_authenticate(
                    user=self.inventory_employee
                )

                barrier.wait(timeout=15)

                response = client.post(
                    self.list_url,
                    {
                        "item": self.item.id,
                        "movement_type": "OUT",
                        "quantity": "20.00",
                        "description": "Concurrent stock out",
                    },
                    format="json",
                )

                return response.status_code

            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(create_stock_out_request)
                for _ in range(2)
            ]

            response_statuses = [
                future.result(timeout=30)
                for future in futures
            ]

        self.item.refresh_from_db()

        self.assertEqual(
            response_statuses.count(status.HTTP_201_CREATED),
            1,
        )

        self.assertEqual(
            response_statuses.count(status.HTTP_400_BAD_REQUEST),
            1,
        )

        self.assertEqual(
            self.item.quantity,
            Decimal("10.00"),
        )

        self.assertEqual(
            StockMovement.objects.filter(
                item=self.item,
                movement_type=StockMovement.MovementType.OUT,
            ).count(),
            1,
        )

    # بررسی جلوگیری از اعمال هم‌زمان و تکراری یک حرکت انبار
    def test_concurrent_application_of_same_movement_updates_stock_once(self):
        movement = StockMovement.objects.create(
            item=self.item,
            movement_type=StockMovement.MovementType.IN,
            quantity=Decimal("5.00"),
        )

        barrier = Barrier(2)

        def apply_movement():
            close_old_connections()

            try:
                current_movement = StockMovement.objects.get(
                    pk=movement.pk
                )
                actor = User.objects.get(pk=self.manager.pk)

                barrier.wait(timeout=15)

                current_movement.apply_movement(actor=actor)

            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(apply_movement)
                for _ in range(2)
            ]

            for future in futures:
                future.result(timeout=30)

        self.item.refresh_from_db()
        movement.refresh_from_db()

        self.assertEqual(
            self.item.quantity,
            Decimal("35.00"),
        )
        self.assertIsNotNone(movement.applied_at)

        self.assertEqual(
            TimelineEvent.objects.filter(
                title="Inventory Movement",
            ).count(),
            1,
        )