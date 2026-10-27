
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User
from rooms.models import Room


# =========================================================
# تست‌های API و دسترسی‌های اتاق‌ها (Rooms)
# =========================================================
class RoomAPITests(APITestCase):

    def setUp(self):
        # ساخت کاربران با نقش‌های مختلف برای بررسی سطح دسترسی
        self.manager = User.objects.create_user(
            username="rooms_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )
        self.reception = User.objects.create_user(
            username="rooms_reception",
            password="TestPass!2026",
            role=User.Role.RECEPTION,
        )
        self.housekeeping = User.objects.create_user(
            username="rooms_housekeeping",
            password="TestPass!2026",
            role=User.Role.HOUSEKEEPING,
        )
        self.maintenance = User.objects.create_user(
            username="rooms_maintenance",
            password="TestPass!2026",
            role=User.Role.MAINTENANCE,
        )
        self.inventory = User.objects.create_user(
            username="rooms_inventory",
            password="TestPass!2026",
            role=User.Role.INVENTORY,
        )

        # ساخت یک اتاق نمونه برای استفاده در تست‌ها
        self.room = Room.objects.create(
            number="101",
            floor=1,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=150,
            description="Test room",
        )

        self.rooms_url = reverse("room-list")
        self.public_rooms_url = reverse("public-room-list")

    # تست ۱: کاربران واردنشده نباید به فهرست داخلی اتاق‌ها دسترسی داشته باشند
    def test_unauthenticated_user_cannot_list_rooms(self):
        response = self.client.get(self.rooms_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # تست ۲: مدیر باید بتواند فهرست اتاق‌ها را مشاهده کند
    def test_manager_can_list_rooms(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.rooms_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    # تست ۳: پذیرش باید بتواند فهرست اتاق‌ها را مشاهده کند
    def test_reception_can_list_rooms(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.rooms_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست ۴: خانه‌داری باید بتواند اتاق‌ها را مشاهده کند
    def test_housekeeping_can_list_rooms(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(self.rooms_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست ۵: تعمیرات باید بتواند اتاق‌ها را مشاهده کند
    def test_maintenance_can_list_rooms(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.rooms_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست ۶: انبار باید بتواند اتاق‌ها را مشاهده کند
    def test_inventory_can_list_rooms(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.get(self.rooms_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست ۷: مدیر باید بتواند اتاق جدید ایجاد کند
    def test_manager_can_create_room(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "102",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 1,
                "price_per_night": 100,
                "description": "New room",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(Room.objects.filter(number="102").exists())

    # تست ۸: پذیرش باید بتواند اتاق جدید ایجاد کند
    def test_reception_can_create_room(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "103",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 1,
                "price_per_night": 100,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    # تست ۹: خانه‌داری نباید بتواند اتاق جدید ایجاد کند
    def test_housekeeping_cannot_create_room(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "104",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 1,
                "price_per_night": 100,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertFalse(Room.objects.filter(number="104").exists())

    # تست ۱۰: تعمیرات نباید بتواند اتاق جدید ایجاد کند
    def test_maintenance_cannot_create_room(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "105",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 1,
                "price_per_night": 100,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست ۱۱: انبار نباید بتواند اتاق جدید ایجاد کند
    def test_inventory_cannot_create_room(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "106",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 1,
                "price_per_night": 100,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست ۱۲: شماره تکراری اتاق نباید پذیرفته شود
    def test_duplicate_room_number_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "101",
                "floor": 2,
                "room_type": Room.RoomType.DOUBLE,
                "capacity": 2,
                "price_per_night": 200,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست ۱۳: تغییر وضعیت اتاق از API معمولی باید نادیده گرفته شود
    def test_room_status_is_read_only(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            reverse("room-detail", args=[self.room.id]),
            {"status": Room.RoomStatus.MAINTENANCE},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

    # تست ۱۴: اطلاعات عمومی اتاق‌ها باید بدون ورود قابل مشاهده باشد
    def test_public_rooms_are_accessible_without_authentication(self):
        response = self.client.get(self.public_rooms_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)

    # تست ۱۵: جزئیات عمومی اتاق باید بدون ورود قابل مشاهده باشد
    def test_public_room_detail_is_accessible(self):
        response = self.client.get(
            reverse("public-room-detail", args=[self.room.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["number"], "101")

    # تست ۱۶: API عمومی نباید اجازه ایجاد اتاق بدهد
    def test_public_api_does_not_allow_room_creation(self):
        response = self.client.post(
            self.public_rooms_url,
            {
                "number": "107",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 1,
                "price_per_night": 100,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # تست ۱۷: نوع اتاق نامعتبر باید رد شود
    def test_invalid_room_type_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "108",
                "floor": 1,
                "room_type": "INVALID_TYPE",
                "capacity": 1,
                "price_per_night": 100,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست ۱۸: ظرفیت منفی اتاق باید رد شود
    def test_negative_capacity_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "109",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": -1,
                "price_per_night": 100,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )


# =========================================================
# تست‌های سرویس محاسبه وضعیت اتاق
# =========================================================
class RoomStatusServiceTests(APITestCase):

    def setUp(self):
        # ساخت اتاقی که وضعیت آن توسط سرویس محاسبه می‌شود
        self.room = Room.objects.create(
            number="201",
            floor=2,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

    # تست ۱۹: بدون فعالیت تعمیرات یا خانه‌داری، وضعیت اتاق آزاد می‌شود
    def test_room_status_is_available_without_active_work(self):
        from rooms.services import refresh_room_status

        self.room.status = Room.RoomStatus.CLEANING
        self.room.save(update_fields=["status"])

        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.AVAILABLE,
        )

    # تست ۲۰: وضعیت اشغال‌شده بدون فعالیت دیگر حفظ می‌شود
    def test_occupied_room_remains_occupied(self):
        from rooms.services import refresh_room_status

        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.OCCUPIED,
        )
