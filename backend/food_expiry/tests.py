from datetime import timedelta
from decimal import Decimal

from django.core.exceptions import ValidationError
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient
from unittest.mock import patch
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from django.db import close_old_connections
from django.test import TransactionTestCase

from users.models import User
from notifications.models import Notification
from food_expiry.models import Food, FoodItem, FoodStock, FoodStockMovement
from food_expiry.utils import create_expiry_notifications


class FoodExpiryModelTests(TestCase):
    def setUp(self):
        self.food = Food.objects.create(
            name="Milk",
            category="Dairy",
            unit=Food.Unit.LITER,
        )
        self.item = FoodItem.objects.create(
            food=self.food,
            minimum_quantity=Decimal("5.00"),
        )
        self.stock = FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("10.00"),
            expiration_date=timezone.now().date() + timedelta(days=10),
        )

    # بررسی مقدار پیش‌فرض واحد غذا
    def test_food_default_unit(self):
        food = Food.objects.create(name="Apple", category="Fruit")
        self.assertEqual(food.unit, Food.Unit.PIECE)

    # بررسی نمایش نام غذا
    def test_food_string_representation(self):
        self.assertEqual(str(self.food), "Milk")

    # بررسی یکتا بودن نام غذا
    def test_food_name_must_be_unique(self):
        with self.assertRaises(Exception):
            Food.objects.create(name="Milk", category="Other")

    # بررسی نمایش نام غذا در آیتم انبار
    def test_food_item_string_representation(self):
        self.assertEqual(str(self.item), "Milk")

    # بررسی ویژگی‌های نام، دسته‌بندی و واحد غذا
    def test_food_item_properties(self):
        self.assertEqual(self.item.name, "Milk")
        self.assertEqual(self.item.category, "Dairy")
        self.assertEqual(self.item.unit, Food.Unit.LITER)

    # بررسی مجموع موجودی همه محموله‌های یک غذا
    def test_total_quantity_sums_all_stocks(self):
        FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("2.50"),
            expiration_date=timezone.now().date() + timedelta(days=20),
        )
        self.assertEqual(self.item.total_quantity(), Decimal("12.50"))

    # بررسی تشخیص موجودی کمتر از حداقل
    def test_is_low_stock_when_quantity_below_minimum(self):
        self.stock.quantity = Decimal("4.00")
        self.stock.save()
        self.assertTrue(self.item.is_low_stock())

    # بررسی تشخیص موجودی برابر حداقل
    def test_is_low_stock_when_quantity_equals_minimum(self):
        self.stock.quantity = Decimal("5.00")
        self.stock.save()
        self.assertTrue(self.item.is_low_stock())

    # بررسی موجودی بیشتر از حداقل
    def test_is_not_low_stock_when_quantity_above_minimum(self):
        self.assertFalse(self.item.is_low_stock())

    # بررسی اینکه مجموع موجودی صفر به‌عنوان موجودی کم شناخته نشود
    def test_is_not_low_stock_when_total_quantity_is_zero(self):
        self.stock.delete()

        self.assertEqual(self.item.total_quantity(), Decimal("0"))
        self.assertFalse(self.item.is_low_stock())

    # بررسی جلوگیری از حذف غذایی که آیتم انبار دارد
    def test_food_cannot_be_deleted_while_food_item_exists(self):
        from django.db.models import ProtectedError

        with self.assertRaises(ProtectedError):
            self.food.delete()

    # بررسی نمایش اطلاعات محموله موجودی
    def test_food_stock_string_representation(self):
        expected = f"Milk - {self.stock.quantity} - {self.stock.expiration_date}"
        self.assertEqual(str(self.stock), expected)

    # بررسی تشخیص تاریخ انقضای گذشته
    def test_stock_is_expired(self):
        self.stock.expiration_date = timezone.now().date() - timedelta(days=1)
        self.stock.save()
        self.assertTrue(self.stock.is_expired())

    # بررسی منقضی نبودن محموله با تاریخ امروز
    def test_stock_expiring_today_is_not_expired(self):
        self.stock.expiration_date = timezone.now().date()
        self.stock.save()
        self.assertFalse(self.stock.is_expired())

    # بررسی تشخیص انقضا در بازه پیش‌فرض سه‌روزه
    def test_stock_expiring_soon_within_default_window(self):
        self.stock.expiration_date = timezone.now().date() + timedelta(days=2)
        self.stock.save()
        self.assertTrue(self.stock.is_expiring_soon())

    # بررسی خارج بودن تاریخ انقضای دور از بازه هشدار
    def test_stock_not_expiring_soon_outside_default_window(self):
        self.stock.expiration_date = timezone.now().date() + timedelta(days=5)
        self.stock.save()
        self.assertFalse(self.stock.is_expiring_soon())

    # بررسی امکان تعیین تعداد روزهای هشدار
    def test_stock_expiring_soon_custom_days(self):
        self.stock.expiration_date = timezone.now().date() + timedelta(days=7)
        self.stock.save()
        self.assertTrue(self.stock.is_expiring_soon(days=7))

    # بررسی نمایش گردش موجودی
    def test_movement_string_representation(self):
        movement = FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.IN,
            quantity=Decimal("3.00"),
        )
        self.assertEqual(str(movement), "Milk - IN - 3.00")

    # بررسی جلوگیری از خروج بیشتر از موجودی در اعتبارسنجی مدل
    def test_stock_out_greater_than_available_fails_model_validation(self):
        movement = FoodStockMovement(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.OUT,
            quantity=Decimal("11.00"),
        )
        with self.assertRaises(ValidationError):
            movement.clean()

    # بررسی مجاز بودن خروج برابر با موجودی
    def test_stock_out_equal_to_available_passes_model_validation(self):
        movement = FoodStockMovement(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.OUT,
            quantity=Decimal("10.00"),
        )
        movement.clean()

    # بررسی افزایش موجودی در گردش ورود
    def test_apply_stock_in_increases_quantity(self):
        movement = FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.IN,
            quantity=Decimal("3.00"),
        )
        movement.apply_movement()
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, Decimal("13.00"))

    # بررسی کاهش موجودی در گردش خروج
    def test_apply_stock_out_decreases_quantity(self):
        movement = FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.OUT,
            quantity=Decimal("3.00"),
        )
        movement.apply_movement()
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, Decimal("7.00"))

    # بررسی جلوگیری از اعمال دوباره یک گردش خروج موجودی
    def test_stock_movement_cannot_be_applied_twice(self):
        movement = FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.OUT,
            quantity=Decimal("3.00"),
        )

        movement.apply_movement()
        movement.apply_movement()

        self.stock.refresh_from_db()

        self.assertEqual(
            self.stock.quantity,
            Decimal("7.00"),
        )

        # بررسی ثبت وضعیت اعمال‌شده پس از اجرای موفق گردش موجودی
    def test_stock_movement_is_marked_as_applied(self):
        movement = FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.IN,
            quantity=Decimal("3.00"),
        )

        movement.apply_movement()

        movement.refresh_from_db()

        self.assertTrue(movement.is_applied)

        # بررسی عدم اعمال گردش خروج نامعتبر و حفظ وضعیت آن
    def test_invalid_stock_out_is_not_applied(self):
        movement = FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.OUT,
            quantity=Decimal("11.00"),
        )

        with self.assertRaises(ValidationError):
            movement.apply_movement()

        self.stock.refresh_from_db()
        movement.refresh_from_db()

        self.assertEqual(self.stock.quantity, Decimal("10.00"))
        self.assertFalse(movement.is_applied)

class FoodExpiryNotificationTests(TestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="food_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.inventory = User.objects.create_user(
            username="food_inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )
        self.reception = User.objects.create_user(
            username="food_reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        self.food = Food.objects.create(
            name="Yogurt",
            category="Dairy",
            unit=Food.Unit.PIECE,
        )
        self.item = FoodItem.objects.create(
            food=self.food,
            minimum_quantity=Decimal("2.00"),
        )

    # بررسی ایجاد اعلان برای غذای نزدیک به انقضا
    def test_expiry_notification_created_for_manager_and_inventory(self):
        FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            expiration_date=timezone.now().date() + timedelta(days=2),
        )
        create_expiry_notifications()

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                title="Food Expiry Alert",
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).exists()
        )
        self.assertTrue(
            Notification.objects.filter(
                recipient=self.inventory,
                title="Food Expiry Alert",
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).exists()
        )

    # بررسی عدم ارسال اعلان انقضا به پذیرش
    def test_expiry_notification_not_sent_to_reception(self):
        FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            expiration_date=timezone.now().date() + timedelta(days=1),
        )
        create_expiry_notifications()

        self.assertFalse(
            Notification.objects.filter(
                recipient=self.reception,
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).exists()
        )

    # بررسی جلوگیری از تکرار اعلان انقضا در اجرای مجدد
    def test_expiry_notifications_are_not_duplicated(self):
        FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            expiration_date=timezone.now().date() + timedelta(days=1),
        )
        create_expiry_notifications()
        create_expiry_notifications()

        self.assertEqual(
            Notification.objects.filter(
                recipient=self.manager,
                title="Food Expiry Alert",
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).count(),
            1,
        )

    # بررسی عدم ایجاد اعلان برای غذای بدون محموله موجودی
    def test_no_expiry_notification_without_stock(self):
        create_expiry_notifications()
        self.assertFalse(
            Notification.objects.filter(
                recipient=self.manager,
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).exists()
        )

    # بررسی عدم ایجاد اعلان برای غذای دارای تاریخ انقضای دور
    def test_no_expiry_notification_when_expiration_is_far_away(self):
        FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            expiration_date=timezone.now().date() + timedelta(days=10),
        )
        create_expiry_notifications()

        self.assertFalse(
            Notification.objects.filter(
                recipient=self.manager,
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).exists()
        )

    # بررسی عدم ارسال اعلان به مدیر غیرفعال
    def test_expiry_notification_not_sent_to_inactive_manager(self):
        self.manager.is_active = False
        self.manager.save()

        FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            expiration_date=timezone.now().date() + timedelta(days=1),
        )
        create_expiry_notifications()

        self.assertFalse(
            Notification.objects.filter(
                recipient=self.manager,
                notification_type=Notification.NotificationType.FOOD_EXPIRY,
            ).exists()
        )


class FoodExpiryAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="api_food_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.inventory = User.objects.create_user(
            username="api_food_inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )
        self.reception = User.objects.create_user(
            username="api_food_reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        self.food = Food.objects.create(
            name="Rice",
            category="Grains",
            unit=Food.Unit.KILOGRAM,
        )
        self.item = FoodItem.objects.create(
            food=self.food,
            minimum_quantity=Decimal("3.00"),
        )
        self.stock = FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("10.00"),
            expiration_date=timezone.now().date() + timedelta(days=30),
        )

        self.food_url = reverse("food-list")
        self.food_item_url = reverse("food-item-list")
        self.stock_url = reverse("food-stock-list")
        self.movement_url = reverse("food-stock-movement-list")

    # بررسی رد درخواست کاربر ناشناس
    def test_anonymous_user_cannot_access_food_list(self):
        response = self.client.get(self.food_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    # بررسی دسترسی مدیر به فهرست غذاها
    def test_manager_can_list_foods(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.food_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی دسترسی انباردار به فهرست غذاها
    def test_inventory_can_list_foods(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.get(self.food_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی عدم دسترسی پذیرش به فهرست غذاها
    def test_reception_cannot_list_foods(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.food_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی فقط‌خواندنی بودن API غذاها
    def test_food_api_is_read_only(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.food_url,
            {"name": "Bread", "category": "Bakery", "unit": "PIECE"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    # بررسی دسترسی به فهرست آیتم‌های غذا
    def test_manager_can_list_food_items(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.food_item_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی نمایش مجموع موجودی در پاسخ آیتم غذا
    def test_food_item_response_contains_total_quantity(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.food_item_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            Decimal(str(response.data[0]["total_quantity"])),
            Decimal("10.00"),
        )

    # بررسی دسترسی مدیر به فهرست محموله‌های موجودی
    def test_manager_can_list_food_stocks(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.stock_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی نمایش محموله‌های واقعی موجودی در فهرست API
    def test_food_stock_list_returns_food_stocks_not_movements(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.stock_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.stock.id)

    # بررسی نمایش نداشتن سابقه گردش برای محموله جدید
    def test_food_stock_response_shows_no_movements(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.stock_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data[0]["has_movements"])

    # بررسی نمایش سابقه گردش پس از ثبت گردش انبار
    def test_food_stock_response_shows_existing_movements(self):
        FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.IN,
            quantity=Decimal("2.00"),
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.stock_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data[0]["has_movements"])

    # بررسی مرتب بودن محموله‌ها بر اساس نزدیک‌ترین تاریخ انقضا
    def test_food_stock_list_is_ordered_by_expiration_date(self):
        today = timezone.now().date()

        later_stock = FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            expiration_date=today + timedelta(days=60),
        )
        earlier_stock = FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("5.00"),
            expiration_date=today + timedelta(days=10),
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.stock_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        returned_ids = [stock["id"] for stock in response.data]

        self.assertEqual(
            returned_ids,
            [earlier_stock.id, self.stock.id, later_stock.id],
        )

    # بررسی دسترسی انباردار به فهرست محموله‌های موجودی
    def test_inventory_can_list_food_stocks(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.get(self.stock_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی دسترسی انباردار به فهرست آیتم‌های غذا
    def test_inventory_can_list_food_items(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.get(self.food_item_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی جلوگیری از ویرایش محموله موجودی توسط انباردار
    def test_inventory_cannot_update_food_stock(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.patch(
            reverse("food-stock-detail", args=[self.stock.id]),
            {"description": "Unauthorized update"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.stock.refresh_from_db()
        self.assertNotEqual(
            self.stock.description,
            "Unauthorized update",
        )

    # بررسی جلوگیری از حذف محموله موجودی توسط انباردار
    def test_inventory_cannot_delete_food_stock(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.delete(
            reverse("food-stock-detail", args=[self.stock.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertTrue(
            FoodStock.objects.filter(id=self.stock.id).exists()
        )

    # بررسی عدم دسترسی پذیرش به محموله‌های موجودی
    def test_reception_cannot_list_food_stocks(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.stock_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی امکان ثبت محموله جدید توسط انباردار
    def test_inventory_can_create_food_stock(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.post(
            self.stock_url,
            {
                "item": self.item.id,
                "quantity": "8.00",
                "expiration_date": (
                    timezone.now().date() + timedelta(days=20)
                ).isoformat(),
                "description": "New batch",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    # بررسی بازگشت ایجاد محموله در صورت شکست ارسال اعلان موجودی کم
    @patch(
        "food_expiry.views.notify_managers_and_inventory",
        side_effect=RuntimeError("Notification failed."),
    )
    def test_food_stock_creation_rolls_back_if_notification_fails(self, notify):
        self.client.force_authenticate(user=self.inventory)

        self.item.minimum_quantity = Decimal("20.00")
        self.item.save(update_fields=["minimum_quantity"])

        previous_count = FoodStock.objects.count()

        with self.assertRaises(RuntimeError):
            self.client.post(
                self.stock_url,
                {
                    "item": self.item.id,
                    "quantity": "2.00",
                    "expiration_date": (
                        timezone.now().date() + timedelta(days=20)
                    ).isoformat(),
                    "description": "New batch",
                },
                format="json",
            )

        self.assertEqual(FoodStock.objects.count(), previous_count)
        notify.assert_called_once()

    # بررسی ایجاد اعلان کمبود موجودی هنگام ثبت محموله کم
    def test_creating_low_stock_creates_low_stock_notifications(self):
        self.item.minimum_quantity = Decimal("20.00")
        self.item.save()

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.stock_url,
            {
                "item": self.item.id,
                "quantity": "1.00",
                "expiration_date": (
                    timezone.now().date() + timedelta(days=20)
                ).isoformat(),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Notification.objects.filter(
                title="Low Food Stock Alert",
                notification_type=Notification.NotificationType.LOW_STOCK,
            ).exists()
        )

    # بررسی جلوگیری از ثبت محموله با مقدار صفر
    def test_create_food_stock_rejects_zero_quantity(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.stock_url,
            {
                "item": self.item.id,
                "quantity": "0",
                "expiration_date": (
                    timezone.now().date() + timedelta(days=20)
                ).isoformat(),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی دسترسی مدیر به ثبت گردش موجودی
    def test_manager_can_create_stock_movement(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.movement_url,
            {
                "stock": self.stock.id,
                "movement_type": "IN",
                "quantity": "2.00",
                "description": "Restock",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, Decimal("12.00"))

        # بررسی rollback گردش موجودی در صورت شکست ایجاد رویداد Timeline
    @patch(
        "food_expiry.models.create_timeline_event",
        side_effect=Exception("Timeline failure"),
    )
    def test_stock_movement_rolls_back_if_timeline_fails(
        self,
        mock_timeline,
    ):
        self.client.force_authenticate(user=self.manager)
        self.client.raise_request_exception = False

        original_quantity = self.stock.quantity
        original_movements_count = FoodStockMovement.objects.count()

        response = self.client.post(
            self.movement_url,
            {
                "stock": self.stock.id,
                "movement_type": "OUT",
                "quantity": "2.00",
                "description": "Rollback test",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

        self.stock.refresh_from_db()

        self.assertEqual(self.stock.quantity, original_quantity)
        self.assertEqual(
            FoodStockMovement.objects.count(),
            original_movements_count,
        )

        mock_timeline.assert_called_once()

    # بررسی دسترسی انباردار به ثبت گردش موجودی
    def test_inventory_can_create_stock_movement(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.post(
            self.movement_url,
            {
                "stock": self.stock.id,
                "movement_type": "OUT",
                "quantity": "2.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, Decimal("8.00"))

    # بررسی ارسال اعلان کمبود موجودی پس از گردش خروج
    def test_stock_out_creates_low_stock_notifications(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.movement_url,
            {
                "stock": self.stock.id,
                "movement_type": "OUT",
                "quantity": "8.00",
                "description": "Low stock test",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, Decimal("2.00"))

        for user in [self.manager, self.inventory]:
            self.assertTrue(
                Notification.objects.filter(
                    recipient=user,
                    title="Low Food Stock Alert",
                    notification_type=Notification.NotificationType.LOW_STOCK,
                ).exists()
            )

    # بررسی جلوگیری از ایجاد اعلان تکراری وقتی موجودی از قبل کم است
    def test_stock_out_does_not_duplicate_low_stock_notifications(self):
        self.client.force_authenticate(user=self.manager)

        for quantity in ["8.00", "1.00"]:
            response = self.client.post(
                self.movement_url,
                {
                    "stock": self.stock.id,
                    "movement_type": "OUT",
                    "quantity": quantity,
                },
                format="json",
            )
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        for user in [self.manager, self.inventory]:
            self.assertEqual(
                Notification.objects.filter(
                    recipient=user,
                    title="Low Food Stock Alert",
                    notification_type=Notification.NotificationType.LOW_STOCK,
                ).count(),
                1,
            )

    # بررسی ایجاد اعلان جدید پس از افزایش موجودی و عبور دوباره به وضعیت کمبود
    def test_low_stock_notification_is_created_after_replenishment_and_new_stock_out(self):
        self.client.force_authenticate(user=self.manager)

        movements = [
            ("OUT", "8.00"),
            ("IN", "10.00"),
            ("OUT", "10.00"),
        ]

        for movement_type, quantity in movements:
            response = self.client.post(
                self.movement_url,
                {
                    "stock": self.stock.id,
                    "movement_type": movement_type,
                    "quantity": quantity,
                },
                format="json",
            )
            self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, Decimal("2.00"))

        for user in [self.manager, self.inventory]:
            self.assertEqual(
                Notification.objects.filter(
                    recipient=user,
                    title="Low Food Stock Alert",
                    notification_type=Notification.NotificationType.LOW_STOCK,
                ).count(),
                2,
            )

    # بررسی رد خروج بیشتر از موجودی از طریق API
    def test_stock_movement_api_rejects_excessive_stock_out(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.movement_url,
            {
                "stock": self.stock.id,
                "movement_type": "OUT",
                "quantity": "11.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی عدم دسترسی پذیرش به ثبت گردش موجودی
    def test_reception_cannot_create_stock_movement(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            self.movement_url,
            {
                "stock": self.stock.id,
                "movement_type": "IN",
                "quantity": "2.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی ممنوع بودن ویرایش گردش موجودی از طریق API
    def test_stock_movement_update_is_not_allowed(self):
        movement = FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.IN,
            quantity=Decimal("1.00"),
        )
        self.client.force_authenticate(user=self.manager)
        response = self.client.patch(
            reverse("food-stock-movement-detail", args=[movement.id]),
            {"quantity": "2.00"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    # بررسی ممنوع بودن حذف گردش موجودی از طریق API
    def test_stock_movement_delete_is_not_allowed(self):
        movement = FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.IN,
            quantity=Decimal("1.00"),
        )
        self.client.force_authenticate(user=self.manager)
        response = self.client.delete(
            reverse("food-stock-movement-detail", args=[movement.id])
        )
        self.assertEqual(response.status_code, status.HTTP_405_METHOD_NOT_ALLOWED)

    # بررسی مجاز بودن خروج تمام موجودی از طریق API
    def test_stock_movement_api_allows_stock_out_equal_to_available(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.movement_url,
            {
                "stock": self.stock.id,
                "movement_type": "OUT",
                "quantity": "10.00",
                "description": "Complete stock usage",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, Decimal("0.00"))
        # بررسی عدم تغییر موجودی پس از رد خروج بیشتر از موجودی
    def test_rejected_stock_out_does_not_change_stock_quantity(self):
        self.client.force_authenticate(user=self.manager)

        original_quantity = self.stock.quantity

        response = self.client.post(
            self.movement_url,
            {
                "stock": self.stock.id,
                "movement_type": "OUT",
                "quantity": "10.01",
                "description": "Excessive stock out",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, original_quantity)

        # بررسی جلوگیری از تغییر مستقیم مقدار محموله پس از ثبت اولیه
    def test_manager_cannot_manually_change_food_stock_quantity(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            reverse("food-stock-detail", args=[self.stock.id]),
            {"quantity": "999.00"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        self.stock.refresh_from_db()
        self.assertEqual(self.stock.quantity, Decimal("10.00"))

    # بررسی حفظ سوابق گردش انبار هنگام حذف محموله دارای گردش
    def test_food_stock_with_movements_cannot_be_deleted(self):
        FoodStockMovement.objects.create(
            stock=self.stock,
            movement_type=FoodStockMovement.MovementType.IN,
            quantity=Decimal("2.00"),
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(
            reverse("food-stock-detail", args=[self.stock.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertTrue(
            FoodStock.objects.filter(id=self.stock.id).exists()
        )
        self.assertEqual(
            FoodStockMovement.objects.filter(stock=self.stock).count(),
            1,
        )

    # بررسی امکان حذف محموله‌ای که هیچ سابقه گردش انبار ندارد
    def test_food_stock_without_movements_can_be_deleted(self):
        self.client.force_authenticate(user=self.manager)

        stock_id = self.stock.id

        response = self.client.delete(
            reverse("food-stock-detail", args=[stock_id])
        )

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(
            FoodStock.objects.filter(id=stock_id).exists()
        )
        self.assertFalse(
            FoodStockMovement.objects.filter(stock_id=stock_id).exists()
        )

class FoodStockMovementConcurrencyTests(TransactionTestCase):

    def setUp(self):
        self.food = Food.objects.create(
            name="Concurrent Milk",
            category="Dairy",
            unit=Food.Unit.LITER,
        )

        self.item = FoodItem.objects.create(
            food=self.food,
            minimum_quantity=Decimal("2.00"),
        )

        self.stock = FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("10.00"),
            expiration_date=timezone.now().date() + timedelta(days=10),
        )

        self.stock_id = self.stock.id
        self.barrier = Barrier(2)

    # اجرای درخواست خروج موجودی در یک اتصال مستقل
    def perform_stock_out(self, stock_id, quantity="7.00"):
        close_old_connections()

        try:
            from django.db import connection
            from rest_framework.test import APIClient

            connection.ensure_connection()

            client = APIClient()
            client.force_authenticate(
                user=User.objects.create_user(
                    username=f"inventory_{__import__('threading').get_ident()}",
                    password="TestPass123!",
                    role=User.Role.INVENTORY,
                )
            )

            self.barrier.wait(timeout=15)

            response = client.post(
                reverse("food-stock-movement-list"),
                {
                    "stock": stock_id,
                    "movement_type": "OUT",
                    "quantity": quantity,
                    "description": "Concurrent stock out",
                },
                format="json",
            )

            return response.status_code

        finally:
            close_old_connections()

    # بررسی جلوگیری از خروج هم‌زمان بیش از موجودی یک محموله
    def test_concurrent_stock_out_does_not_exceed_available_quantity(self):
        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(
                    self.perform_stock_out,
                    self.stock_id,
                )
                for _ in range(2)
            ]

            results = [
                future.result(timeout=30)
                for future in futures
            ]

        self.stock.refresh_from_db()

        self.assertEqual(
            results.count(status.HTTP_201_CREATED),
            1,
        )

        self.assertEqual(
            results.count(status.HTTP_400_BAD_REQUEST),
            1,
        )

        self.assertEqual(
            self.stock.quantity,
            Decimal("3.00"),
        )

        self.assertEqual(
            FoodStockMovement.objects.filter(
                stock=self.stock,
                movement_type=FoodStockMovement.MovementType.OUT,
            ).count(),
            1,
        )

    # بررسی هماهنگی موجودی کل و اعلان کمبود در خروج هم‌زمان از دو محموله
    def test_concurrent_stock_out_from_different_stocks_checks_total_quantity(self):
        self.item.minimum_quantity = Decimal("10.00")
        self.item.save()

        second_stock = FoodStock.objects.create(
            item=self.item,
            quantity=Decimal("10.00"),
            expiration_date=timezone.now().date() + timedelta(days=20),
        )

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(
                    self.perform_stock_out,
                    self.stock.id,
                    "6.00",
                ),
                executor.submit(
                    self.perform_stock_out,
                    second_stock.id,
                    "6.00",
                ),
            ]

            results = [
                future.result(timeout=30)
                for future in futures
            ]

        self.stock.refresh_from_db()
        second_stock.refresh_from_db()

        self.assertEqual(
            results.count(status.HTTP_201_CREATED),
            2,
        )

        self.assertEqual(
            self.stock.quantity + second_stock.quantity,
            Decimal("8.00"),
        )

        self.assertEqual(
            FoodStockMovement.objects.filter(
                stock__item=self.item,
                movement_type=FoodStockMovement.MovementType.OUT,
            ).count(),
            2,
        )

        self.assertEqual(
            Notification.objects.filter(
                title="Low Food Stock Alert",
                notification_type=Notification.NotificationType.LOW_STOCK,
            ).count(),
            2,
        )