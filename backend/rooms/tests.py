from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier

from django.db import close_old_connections
from django.db.models.deletion import ProtectedError
from django.test import TransactionTestCase, skipUnlessDBFeature
from django.urls import reverse
from django.core.management import call_command

from rest_framework import status
from rest_framework.test import APITestCase, APIClient

from guests.models import Guest
from housekeeping.models import HousekeepingTask
from maintenance.models import MaintenanceTicket
from reservations.models import Reservation
from rooms.models import Room, RoomMaintenancePeriod
from rooms.services import refresh_room_status
from users.models import User
from notifications.models import Notification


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

    # تست: فیلد is_active باید در API داخلی اتاق نمایش داده شود
    def test_room_api_exposes_is_active(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            reverse("room-detail", args=[self.room.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("is_active", response.data)
        self.assertTrue(response.data["is_active"])

    # تست: مدیر نباید بتواند وضعیت فعال‌بودن اتاق را از API معمولی تغییر دهد
    def test_room_is_active_is_read_only(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            reverse("room-detail", args=[self.room.id]),
            {"is_active": False},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()
        self.assertTrue(self.room.is_active)

    # تست ۱۵: جزئیات عمومی اتاق بدون QR Token قابل دسترسی نیست
    def test_public_room_detail_requires_valid_token(self):
        response = self.client.get(
            reverse("public-room-detail", args=[self.room.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست: جزئیات عمومی اتاق با QR Token معتبر قابل مشاهده است
    def test_public_room_detail_is_accessible_with_valid_token(self):
        self.client.force_authenticate(user=self.manager)

        token_response = self.client.get(
            reverse("room-qr-token", args=[self.room.id])
        )

        self.assertEqual(token_response.status_code, status.HTTP_200_OK)

        token = token_response.data["qr_token"]
        self.client.force_authenticate(user=None)

        response = self.client.get(
            reverse("public-room-detail", args=[self.room.id]),
            {"token": token},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["number"], "101")
        self.assertNotIn("status", response.data)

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

    # بررسی رد شدن ظرفیت صفر از طریق API
    def test_zero_capacity_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "110",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 0,
                "price_per_night": 100,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(Room.objects.filter(number="110").exists())

    # بررسی رد شدن قیمت صفر از طریق API
    def test_zero_room_price_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "111",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 1,
                "price_per_night": 0,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(Room.objects.filter(number="111").exists())

    # بررسی رد شدن قیمت منفی از طریق API
    def test_negative_room_price_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.rooms_url,
            {
                "number": "112",
                "floor": 1,
                "room_type": Room.RoomType.SINGLE,
                "capacity": 1,
                "price_per_night": -100,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(Room.objects.filter(number="112").exists())

    # بررسی محدودیت دیتابیس برای جلوگیری از ذخیره ظرفیت و قیمت صفر
    def test_database_rejects_zero_capacity_and_price(self):
        from django.db import IntegrityError, transaction

        invalid_room_data = [
            {
                "number": "113",
                "capacity": 0,
                "price_per_night": 100,
            },
            {
                "number": "114",
                "capacity": 1,
                "price_per_night": 0,
            },
        ]

        for room_data in invalid_room_data:
            with self.subTest(room_data=room_data):
                with self.assertRaises(IntegrityError):
                    with transaction.atomic():
                        Room.objects.create(
                            number=room_data["number"],
                            floor=1,
                            room_type=Room.RoomType.SINGLE,
                            capacity=room_data["capacity"],
                            price_per_night=room_data[
                                "price_per_night"
                            ],
                        )


    # بررسی می‌کند که کارکنان خانه‌داری، تعمیرات و انبار اجازه ویرایش یا حذف اتاق‌ها را ندارند.
    def test_restricted_roles_cannot_update_or_delete_rooms(self):
        restricted_users = [
            self.housekeeping,
            self.maintenance,
            self.inventory,
        ]

        detail_url = reverse("room-detail", args=[self.room.id])

        for user in restricted_users:
            self.client.force_authenticate(user=user)

            update_response = self.client.patch(
                detail_url,
                {"number": "999"},
                format="json",
            )

            self.assertEqual(
                update_response.status_code,
                status.HTTP_403_FORBIDDEN,
            )

            self.room.refresh_from_db()
            self.assertEqual(self.room.number, "101")

            delete_response = self.client.delete(detail_url)

            self.assertEqual(
                delete_response.status_code,
                status.HTTP_403_FORBIDDEN,
            )

            self.assertTrue(
                Room.objects.filter(pk=self.room.pk).exists()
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

   
    # تست ۲۰: اتاق دارای رزرو Check-in شده باید اشغال باقی بماند
    def test_occupied_room_remains_occupied(self):
        from rooms.services import refresh_room_status
        from reservations.models import Reservation
        from guests.models import Guest

        # ساخت مهمان آزمایشی
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        # ساخت رزرو فعال با وضعیت Check-in
        Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=date(2026, 11, 1),
            check_out=date(2026, 11, 3),
            number_of_guests=1,
            status=Reservation.Status.CHECKED_IN,
        )

        # ابتدا وضعیت اتاق را به AVAILABLE تغییر می‌دهیم
        self.room.status = Room.RoomStatus.AVAILABLE
        self.room.save(update_fields=["status"])

        # محاسبه مجدد وضعیت اتاق
        refreshed_room = refresh_room_status(self.room)

        # اتاق باید به دلیل رزرو فعال، OCCUPIED شود
        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.OCCUPIED,
        )

    # تست ۲۱: تعمیر فعال باید وضعیت اتاق را MAINTENANCE کند
    def test_active_maintenance_sets_room_status_to_maintenance(self):
        from rooms.services import refresh_room_status
        from maintenance.models import MaintenanceTicket

        # ساخت تیکت تعمیر فعال
        MaintenanceTicket.objects.create(
            room=self.room,
            title="Air Conditioner Repair",
            description="AC is not working",
            status=MaintenanceTicket.Status.OPEN,
        )

        # محاسبه مجدد وضعیت اتاق
        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.MAINTENANCE,
        )

    # تست ۲۲: دارایی حیاتی در حال تعمیر باید اتاق را از دسترس خارج کند
    def test_critical_asset_under_maintenance_sets_room_status_to_maintenance(self):
        from assets.models import Asset

        Asset.objects.create(
            code="ROOM-201-AC",
            name="Air Conditioner",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.room,
            status=Asset.Status.UNDER_MAINTENANCE,
            is_room_critical=True,
        )

        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.MAINTENANCE,
        )

    # تست ۲۳: دارایی غیرحیاتی در حال تعمیر نباید اتاق را از دسترس خارج کند
    def test_non_critical_asset_under_maintenance_keeps_room_available(self):
        from assets.models import Asset

        Asset.objects.create(
            code="ROOM-201-IRON",
            name="Iron",
            asset_type=Asset.AssetType.IRON,
            room=self.room,
            status=Asset.Status.UNDER_MAINTENANCE,
            is_room_critical=False,
        )

        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.AVAILABLE,
        )

    # تست ۲۴: تیکت تعمیر دارایی غیرحیاتی نباید اتاق را مسدود کند
    def test_non_critical_asset_maintenance_ticket_keeps_room_available(self):
        from assets.models import Asset

        asset = Asset.objects.create(
            code="ROOM-201-IRON-TICKET",
            name="Iron",
            asset_type=Asset.AssetType.IRON,
            room=self.room,
            status=Asset.Status.ACTIVE,
            is_room_critical=False,
        )

        MaintenanceTicket.objects.create(
            room=self.room,
            asset=asset,
            title="Iron Repair",
            description="The iron is not working",
            status=MaintenanceTicket.Status.OPEN,
        )

        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.AVAILABLE,
        )

    # تست ۲۵: تیکت تعمیر دارایی حیاتی باید اتاق را مسدود کند
    def test_critical_asset_maintenance_ticket_sets_room_to_maintenance(self):
        from assets.models import Asset

        asset = Asset.objects.create(
            code="ROOM-201-FRIDGE-TICKET",
            name="Refrigerator",
            asset_type=Asset.AssetType.REFRIGERATOR,
            room=self.room,
            status=Asset.Status.ACTIVE,
            is_room_critical=True,
        )

        MaintenanceTicket.objects.create(
            room=self.room,
            asset=asset,
            title="Refrigerator Repair",
            description="The refrigerator is not working",
            status=MaintenanceTicket.Status.OPEN,
        )

        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.MAINTENANCE,
        )

    # تست ۲۳: نظافت فعال باید وضعیت اتاق را CLEANING کند
    def test_active_housekeeping_sets_room_status_to_cleaning(self):
        from rooms.services import refresh_room_status
        from housekeeping.models import HousekeepingTask

        # ایجاد تسک نظافت فعال
        HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
        )

        # محاسبه مجدد وضعیت اتاق
        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.CLEANING,
        )

    # تست ۲۴: تعمیر فعال نسبت به نظافت اولویت دارد
    def test_maintenance_has_priority_over_housekeeping(self):
        from rooms.services import refresh_room_status
        from housekeeping.models import HousekeepingTask
        from maintenance.models import MaintenanceTicket

        # ایجاد تسک نظافت فعال
        HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
        )

        # ایجاد تیکت تعمیر فعال
        MaintenanceTicket.objects.create(
            room=self.room,
            title="Room Maintenance",
            description="Maintenance required",
            status=MaintenanceTicket.Status.OPEN,
        )

        # محاسبه مجدد وضعیت اتاق
        refreshed_room = refresh_room_status(self.room)

        # تعمیر باید نسبت به نظافت اولویت داشته باشد
        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.MAINTENANCE,
        )

        # تست ۲۵: تعمیر فعال نسبت به رزرو Check-in شده اولویت دارد
    def test_maintenance_has_priority_over_checked_in_reservation(self):
        from rooms.services import refresh_room_status
        from maintenance.models import MaintenanceTicket
        from reservations.models import Reservation
        from guests.models import Guest

        # ساخت مهمان آزمایشی
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        # ساخت رزرو فعال
        Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=date(2026, 11, 1),
            check_out=date(2026, 11, 3),
            number_of_guests=1,
            status=Reservation.Status.CHECKED_IN,
        )

        # ایجاد تیکت تعمیر فعال
        MaintenanceTicket.objects.create(
            room=self.room,
            title="Emergency Repair",
            description="Urgent room repair",
            status=MaintenanceTicket.Status.OPEN,
        )

        # محاسبه مجدد وضعیت اتاق
        refreshed_room = refresh_room_status(self.room)

        # تعمیر باید اولویت بالاتری داشته باشد
        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.MAINTENANCE,
        )

    # تست ۲۶: نظافت فعال نسبت به رزرو Check-in شده اولویت دارد
    def test_housekeeping_has_priority_over_checked_in_reservation(self):
        from rooms.services import refresh_room_status
        from housekeeping.models import HousekeepingTask
        from reservations.models import Reservation
        from guests.models import Guest

        # ساخت مهمان آزمایشی
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        # ساخت رزرو فعال
        Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=date(2026, 11, 1),
            check_out=date(2026, 11, 3),
            number_of_guests=1,
            status=Reservation.Status.CHECKED_IN,
        )

        # ایجاد تسک نظافت فعال
        HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
        )

        # محاسبه مجدد وضعیت اتاق
        refreshed_room = refresh_room_status(self.room)

        # نظافت باید نسبت به رزرو اولویت داشته باشد
        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.CLEANING,
        )

        # تست ۲۷: با حل شدن یک تیکت، تعمیر فعال دیگر باید وضعیت اتاق را حفظ کند
    def test_resolving_one_ticket_keeps_room_under_maintenance(self):
        from rooms.services import refresh_room_status
        from maintenance.models import MaintenanceTicket

        # ایجاد دو تیکت تعمیر فعال برای یک اتاق
        first_ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="First Repair",
            description="First maintenance task",
            status=MaintenanceTicket.Status.OPEN,
        )

        second_ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Second Repair",
            description="Second maintenance task",
            status=MaintenanceTicket.Status.OPEN,
        )

        # حل شدن تیکت اول
        first_ticket.status = MaintenanceTicket.Status.RESOLVED
        first_ticket.save()

        # محاسبه مجدد وضعیت اتاق
        refreshed_room = refresh_room_status(self.room)

        # چون تیکت دوم هنوز فعال است، اتاق باید در تعمیرات بماند
        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.MAINTENANCE,
        )

        self.assertTrue(
            MaintenanceTicket.objects.filter(
                pk=second_ticket.pk,
                status=MaintenanceTicket.Status.OPEN,
            ).exists()
        )

    # تست ۲۸: تکمیل یک تسک نظافت نباید وضعیت نظافت تسک دیگر را از بین ببرد
    def test_completing_one_housekeeping_task_keeps_room_cleaning(self):
        from rooms.services import refresh_room_status
        from housekeeping.models import HousekeepingTask

        # ایجاد دو تسک نظافت فعال برای یک اتاق
        first_task = HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
        )

        second_task = HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
        )

        # تکمیل تسک اول
        first_task.complete_task()

        # محاسبه مجدد وضعیت اتاق
        refreshed_room = refresh_room_status(self.room)

        # چون تسک دوم هنوز فعال است، اتاق باید در وضعیت نظافت بماند
        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.CLEANING,
        )

        self.assertEqual(
            second_task.status,
            HousekeepingTask.Status.PENDING,
        )

    def test_resolving_last_maintenance_ticket_returns_room_to_occupied(self):
        # ایجاد مهمان
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        # ایجاد رزرو با وضعیت ورود انجام‌شده
        Reservation.objects.create(
            room=self.room,
            guest=guest,
            check_in=date(2026, 11, 1),
            check_out=date(2026, 11, 3),
            number_of_guests=1,
            status=Reservation.Status.CHECKED_IN,
        )

        # ایجاد تیکت تعمیرات فعال
        ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Test Maintenance",
            description="Testing room status after maintenance",
            status=MaintenanceTicket.Status.OPEN,
        )

        # اطمینان از اینکه اتاق در وضعیت تعمیرات قرار گرفته است
        self.room.refresh_from_db()
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.MAINTENANCE,
        )

        # حل کردن آخرین تیکت تعمیرات
        ticket.status = MaintenanceTicket.Status.RESOLVED
        ticket.save()

        # وضعیت اتاق باید به اشغال‌شده برگردد
        self.room.refresh_from_db()
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.OCCUPIED,
        )

    def test_completing_last_housekeeping_task_returns_room_to_occupied(self):
        # ایجاد مهمان
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        # ایجاد رزرو با وضعیت ورود انجام‌شده
        Reservation.objects.create(
            room=self.room,
            guest=guest,
            check_in=date(2026, 11, 1),
            check_out=date(2026, 11, 3),
            number_of_guests=1,
            status=Reservation.Status.CHECKED_IN,
        )

        # ایجاد تسک نظافت فعال
        task = HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
        )

        # تکمیل آخرین تسک نظافت
        task.complete_task()

        # وضعیت اتاق باید به اشغال‌شده برگردد
        self.room.refresh_from_db()
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.OCCUPIED,
        )

    # بررسی محاسبه وضعیت عملیاتی اتاق حتی پس از غیرفعال‌سازی
    def test_inactive_room_status_is_refreshed(self):
        self.room.is_active = False
        self.room.save()

        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        Reservation.objects.create(
            room=self.room,
            guest=guest,
            check_in=date(2026, 11, 12),
            check_out=date(2026, 11, 16),
            number_of_guests=1,
            status=Reservation.Status.CHECKED_IN,
        )

        refreshed_room = refresh_room_status(self.room)

        self.assertEqual(
            refreshed_room.status,
            Room.RoomStatus.OCCUPIED,
        )
        self.assertFalse(refreshed_room.is_active)


# =========================================================
# تست‌های امنیت و مدیریت QR اتاق‌ها
# =========================================================
class RoomQRTokenAPITests(APITestCase):

    def setUp(self):
        # ساخت کاربران با نقش‌های مختلف
        self.manager = User.objects.create_user(
            username="qr_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        self.reception = User.objects.create_user(
            username="qr_reception",
            password="TestPass!2026",
            role=User.Role.RECEPTION,
        )

        self.housekeeping = User.objects.create_user(
            username="qr_housekeeping",
            password="TestPass!2026",
            role=User.Role.HOUSEKEEPING,
        )

        self.maintenance = User.objects.create_user(
            username="qr_maintenance",
            password="TestPass!2026",
            role=User.Role.MAINTENANCE,
        )

        self.inventory = User.objects.create_user(
            username="qr_inventory",
            password="TestPass!2026",
            role=User.Role.INVENTORY,
        )

        # ساخت اتاق آزمایشی
        self.room = Room.objects.create(
            number="901",
            floor=9,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.qr_url = reverse(
            "room-qr-token",
            args=[self.room.pk],
        )

    # دریافت توکن QR توسط مدیر باید موفق باشد
    def test_manager_can_get_room_qr_token(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.qr_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["room_id"], self.room.pk)
        self.assertTrue(response.data["qr_token"])

    # دریافت توکن QR توسط پذیرش باید موفق باشد
    def test_reception_can_get_room_qr_token(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.qr_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data["qr_token"])

    # توکن QR بدون تغییر nonce باید ثابت بماند
    def test_get_qr_token_returns_same_token_without_rotation(self):
        self.client.force_authenticate(user=self.manager)

        first_response = self.client.get(self.qr_url)
        second_response = self.client.get(self.qr_url)

        self.assertEqual(
            first_response.data["qr_token"],
            second_response.data["qr_token"],
        )

    # مدیر باید بتواند توکن QR را تغییر دهد
    def test_manager_can_rotate_room_qr_token(self):
        self.client.force_authenticate(user=self.manager)

        first_response = self.client.get(self.qr_url)
        old_token = first_response.data["qr_token"]

        rotate_response = self.client.post(self.qr_url)

        self.assertEqual(
            rotate_response.status_code,
            status.HTTP_200_OK,
        )

        new_token = rotate_response.data["qr_token"]

        self.assertNotEqual(old_token, new_token)

    # توکن قبلی پس از چرخش باید نامعتبر شود
    def test_old_qr_token_is_invalid_after_rotation(self):
        from rooms.qr import validate_room_qr_token

        old_token = self.client.get(
            self.qr_url,
            HTTP_AUTHORIZATION=f"Bearer {self.get_access_token()}",
        ).data["qr_token"]

        self.client.force_authenticate(user=self.manager)
        self.client.post(self.qr_url)

        self.room.refresh_from_db()

        self.assertFalse(
            validate_room_qr_token(self.room, old_token)
        )

    # پذیرش باید بتواند توکن QR را تغییر دهد
    def test_reception_can_rotate_room_qr_token(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(self.qr_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # خانه‌داری نباید بتواند توکن QR را دریافت کند
    def test_housekeeping_cannot_get_room_qr_token(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(self.qr_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تعمیرات نباید بتواند توکن QR را دریافت کند
    def test_maintenance_cannot_get_room_qr_token(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.qr_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # انبار نباید بتواند توکن QR را دریافت کند
    def test_inventory_cannot_get_room_qr_token(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.get(self.qr_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # کاربر واردنشده نباید بتواند توکن QR را دریافت کند
    def test_unauthenticated_user_cannot_get_room_qr_token(self):
        response = self.client.get(self.qr_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # فیلد محرمانه QR نباید در API داخلی اتاق نمایش داده شود
    def test_room_api_does_not_expose_qr_nonce(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            reverse("room-detail", args=[self.room.pk])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn("qr_nonce", response.data)

    # فیلدهای محرمانه نباید در API عمومی اتاق نمایش داده شوند
    def test_public_room_api_does_not_expose_qr_nonce(self):
        self.client.force_authenticate(user=self.manager)

        token_response = self.client.get(self.qr_url)

        self.assertEqual(
            token_response.status_code,
            status.HTTP_200_OK,
        )

        token = token_response.data["qr_token"]
        self.client.force_authenticate(user=None)

        response = self.client.get(
            reverse("public-room-detail", args=[self.room.pk]),
            {"token": token},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertNotIn("qr_nonce", response.data)
        self.assertNotIn("status", response.data)

    # توکن QR باید فقط متعلق به اتاقی باشد که برای آن ساخته شده است
    def test_qr_token_cannot_be_used_for_another_room(self):
        from rooms.qr import validate_room_qr_token

        token = self.client.get(
            self.qr_url,
            HTTP_AUTHORIZATION=f"Bearer {self.get_access_token()}",
        ).data["qr_token"]

        another_room = Room.objects.create(
            number="902",
            floor=9,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

        self.assertFalse(
            validate_room_qr_token(another_room, token)
        )

        # تست: دریافت توکن QR برای اتاق غیرفعال باید ممنوع باشد
    def test_manager_cannot_get_qr_token_for_inactive_room(self):
        self.client.force_authenticate(user=self.manager)

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        response = self.client.get(self.qr_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست: چرخاندن و صدور مجدد QR برای اتاق غیرفعال باید ممنوع باشد
    def test_manager_cannot_rotate_qr_token_for_inactive_room(self):
        self.client.force_authenticate(user=self.manager)

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        self.room.refresh_from_db()
        inactive_room_nonce = self.room.qr_nonce

        response = self.client.post(self.qr_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.room.refresh_from_db()
        self.assertEqual(
            self.room.qr_nonce,
            inactive_room_nonce,
        )

    # تست: توکن QR قبلی پس از غیرفعال‌شدن اتاق نباید دسترسی عمومی ایجاد کند
    def test_old_qr_token_cannot_access_inactive_room(self):
        self.client.force_authenticate(user=self.manager)

        token_response = self.client.get(self.qr_url)

        self.assertEqual(
            token_response.status_code,
            status.HTTP_200_OK,
        )

        old_token = token_response.data["qr_token"]

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        self.client.force_authenticate(user=None)

        response = self.client.get(
            reverse("public-room-detail", args=[self.room.pk]),
            {"token": old_token},
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def get_access_token(self):
        from rest_framework_simplejwt.tokens import AccessToken

        self.client.force_authenticate(user=self.manager)

        return str(AccessToken.for_user(self.manager))

    # بررسی امکان دریافت QR جدید پس از فعال‌سازی مجدد اتاق
    def test_reactivated_room_can_receive_new_qr_token(self):
        self.client.force_authenticate(user=self.manager)

        # دریافت توکن اولیه
        first_response = self.client.get(self.qr_url)
        self.assertEqual(first_response.status_code, status.HTTP_200_OK)
        old_token = first_response.data["qr_token"]

        # غیرفعال‌سازی اتاق و ابطال توکن قبلی
        self.room.is_active = False
        self.room.save()

        # فعال‌سازی مجدد اتاق
        self.room.is_active = True
        self.room.save()

        # دریافت توکن جدید
        response = self.client.get(self.qr_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        new_token = response.data["qr_token"]

        # توکن جدید باید با توکن قبلی متفاوت باشد
        self.assertNotEqual(new_token, old_token)

        self.room.refresh_from_db()
        self.assertTrue(self.room.is_active)

    # مدیر باید بتواند اتاق را غیرفعال کند
    def test_manager_can_deactivate_room(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse("room-deactivate", args=[self.room.pk])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()
        self.assertFalse(self.room.is_active)

    # مدیر باید بتواند اتاق غیرفعال را دوباره فعال کند
    def test_manager_can_activate_room(self):
        self.client.force_authenticate(user=self.manager)

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        response = self.client.post(
            reverse("room-activate", args=[self.room.pk])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()
        self.assertTrue(self.room.is_active)

    # پذیرش اجازه فعال یا غیرفعال کردن اتاق را ندارد
    def test_reception_cannot_activate_or_deactivate_room(self):
        self.client.force_authenticate(user=self.reception)

        deactivate_response = self.client.post(
            reverse("room-deactivate", args=[self.room.pk])
        )
        activate_response = self.client.post(
            reverse("room-activate", args=[self.room.pk])
        )

        self.assertEqual(
            deactivate_response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertEqual(
            activate_response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # سایر نقش‌های کارکنان اجازه تغییر وضعیت فعال بودن اتاق را ندارند
    def test_other_staff_roles_cannot_activate_or_deactivate_room(self):
        for user in [self.housekeeping, self.maintenance, self.inventory]:
            self.client.force_authenticate(user=user)

            deactivate_response = self.client.post(
                reverse("room-deactivate", args=[self.room.pk])
            )
            activate_response = self.client.post(
                reverse("room-activate", args=[self.room.pk])
            )

            self.assertEqual(
                deactivate_response.status_code,
                status.HTTP_403_FORBIDDEN,
            )
            self.assertEqual(
                activate_response.status_code,
                status.HTTP_403_FORBIDDEN,
            )

    # کاربر احراز هویت‌نشده اجازه تغییر وضعیت اتاق را ندارد
    def test_unauthenticated_user_cannot_activate_or_deactivate_room(self):
        self.client.force_authenticate(user=None)

        deactivate_response = self.client.post(
            reverse("room-deactivate", args=[self.room.pk])
        )
        activate_response = self.client.post(
            reverse("room-activate", args=[self.room.pk])
        )

        self.assertEqual(
            deactivate_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
        self.assertEqual(
            activate_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # اتاق دارای رزرو در حال اقامت نباید غیرفعال شود
    def test_manager_cannot_deactivate_room_with_checked_in_reservation(self):
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=date(2026, 11, 12),
            check_out=date(2026, 11, 16),
            number_of_guests=1,
            status=Reservation.Status.CHECKED_IN,
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse("room-deactivate", args=[self.room.pk])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.room.refresh_from_db()
        self.assertTrue(self.room.is_active)

    # غیرفعال‌سازی اتاق باید توکن QR قبلی را باطل کند
    def test_deactivating_room_invalidates_old_qr_token(self):
        from rooms.qr import validate_room_qr_token

        self.client.force_authenticate(user=self.manager)

        qr_response = self.client.get(self.qr_url)
        old_token = qr_response.data["qr_token"]

        response = self.client.post(
            reverse("room-deactivate", args=[self.room.pk])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()

        self.assertFalse(
            validate_room_qr_token(self.room, old_token)
        )

    # پس از فعال‌سازی مجدد، دریافت توکن QR جدید باید ممکن باشد
    def test_activated_room_can_receive_new_qr_token(self):
        self.client.force_authenticate(user=self.manager)

        self.client.post(
            reverse("room-deactivate", args=[self.room.pk])
        )

        activate_response = self.client.post(
            reverse("room-activate", args=[self.room.pk])
        )

        self.assertEqual(
            activate_response.status_code,
            status.HTTP_200_OK,
        )

        qr_response = self.client.get(self.qr_url)

        self.assertEqual(
            qr_response.status_code,
            status.HTTP_200_OK,
        )
        self.assertTrue(qr_response.data["qr_token"])

    # غیرفعال‌سازی اتاق نباید سوابق رزرو آن را حذف کند
    def test_deactivation_preserves_room_reservation_history(self):
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456780",
        )

        reservation = Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=date(2026, 11, 20),
            check_out=date(2026, 11, 22),
            number_of_guests=1,
            status=Reservation.Status.CONFIRMED,
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse("room-deactivate", args=[self.room.pk])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()

        self.assertFalse(self.room.is_active)
        self.assertTrue(
            Reservation.objects.filter(pk=reservation.pk).exists()
        )

    # غیرفعال‌سازی دوباره اتاق غیرفعال باید با پاسخ خطا همراه باشد
    def test_cannot_deactivate_already_inactive_room(self):
        self.client.force_authenticate(user=self.manager)

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        response = self.client.post(
            reverse("room-deactivate", args=[self.room.pk])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # فعال‌سازی دوباره اتاق فعال باید با پاسخ خطا همراه باشد
    def test_cannot_activate_already_active_room(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse("room-activate", args=[self.room.pk])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

class RoomDeletionProtectionTests(APITestCase):

    def setUp(self):
        self.room = Room.objects.create(
            number="950",
            floor=9,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

    def test_room_without_operational_history_can_be_deleted(self):
        room_id = self.room.pk

        self.room.delete()

        self.assertFalse(
            Room.objects.filter(pk=room_id).exists()
        )

    def test_room_with_reservation_cannot_be_deleted(self):
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=date(2026, 11, 12),
            check_out=date(2026, 11, 14),
            number_of_guests=1,
        )

        with self.assertRaises(ProtectedError) as context:
            self.room.delete()


        self.assertTrue(
            Room.objects.filter(pk=self.room.pk).exists()
        )

    def test_queryset_delete_cannot_delete_room_with_history(self):
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09123456789",
        )

        Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=date(2026, 11, 12),
            check_out=date(2026, 11, 14),
            number_of_guests=1,
        )

        with self.assertRaises(ProtectedError) as context:
            Room.objects.filter(pk=self.room.pk).delete()


        self.assertTrue(
            Room.objects.filter(pk=self.room.pk).exists()
        )

        # بررسی حفظ سوابق رزرو پس از غیرفعال‌سازی اتاق
    def test_deactivating_room_preserves_operational_history(self):
        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09120000001",
        )

        reservation = Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=date(2026, 11, 12),
            check_out=date(2026, 11, 14),
            number_of_guests=1,
        )

        room_id = self.room.pk
        reservation_id = reservation.pk

        self.room.is_active = False
        self.room.save()

        self.room.refresh_from_db()

        self.assertFalse(self.room.is_active)
        self.assertTrue(
            Room.objects.filter(pk=room_id).exists()
        )
        self.assertTrue(
            Reservation.objects.filter(pk=reservation_id).exists()
        )
        self.assertEqual(
            reservation.room_id,
            room_id,
        )

# =========================================================
# تست‌های هم‌زمانی توکن QR اتاق‌ها
# =========================================================
@skipUnlessDBFeature("has_select_for_update")
class RoomQRConcurrencyTests(TransactionTestCase):

    reset_sequences = True

    def setUp(self):
        # ساخت مدیر برای ارسال درخواست‌های هم‌زمان
        self.manager = User.objects.create_user(
            username="qr_concurrency_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        # ساخت اتاق آزمایشی
        self.room = Room.objects.create(
            number="999",
            floor=9,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.qr_url = reverse(
            "room-qr-token",
            args=[self.room.pk],
        )

    def rotate_qr_token(self, barrier):
        # هر درخواست از اتصال مستقل دیتابیس استفاده می‌کند
        close_old_connections()

        try:
            client = APIClient()
            client.force_authenticate(user=self.manager)

            # شروع هم‌زمان درخواست‌ها
            barrier.wait(timeout=15)

            response = client.post(self.qr_url)

            return response.status_code, response.data

        finally:
            close_old_connections()

    def test_concurrent_qr_rotations_keep_only_final_token_valid(self):
        from rooms.qr import validate_room_qr_token

        # ایجاد مانع برای شروع هم‌زمان دو درخواست
        barrier = Barrier(2)

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(self.rotate_qr_token, barrier)
                for _ in range(2)
            ]

            results = [
                future.result(timeout=30)
                for future in futures
            ]

        # هر دو درخواست چرخش باید موفق باشند
        for response_status, response_data in results:
            self.assertEqual(
                response_status,
                status.HTTP_200_OK,
            )
            self.assertEqual(
                response_data["room_id"],
                self.room.pk,
            )

        # توکن‌های حاصل از دو چرخش باید متفاوت باشند
        tokens = [
            response_data["qr_token"]
            for _, response_data in results
        ]

        self.assertEqual(len(set(tokens)), 2)

        # بررسی اعتبار توکن‌ها در برابر nonce نهایی دیتابیس
        self.room.refresh_from_db()

        valid_tokens = [
            token
            for token in tokens
            if validate_room_qr_token(self.room, token)
        ]

        # فقط توکن آخرین چرخش باید معتبر باقی مانده باشد
        self.assertEqual(len(valid_tokens), 1)


# =========================================================
# تست‌های شروع تعمیر اتاق
# =========================================================


class RoomMaintenanceFinishAPITests(APITestCase):

    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone

        self.manager = User.objects.create_user(
            username="maintenance_finish_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        self.room = Room.objects.create(
            number="702",
            floor=7,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.today = timezone.localdate()

        self.start_url = reverse(
            "room-start-maintenance",
            args=[self.room.pk],
        )

        self.finish_url = reverse(
            "room-finish-maintenance",
            args=[self.room.pk],
        )

        self.client.force_authenticate(user=self.manager)

        # ایجاد تعمیر فوری برای تست پایان تعمیر
        self.start_response = self.client.post(
            self.start_url,
            {
                "maintenance_type": "UNPLANNED",
                "start_date": self.today.isoformat(),
                "expected_end_date": (
                    self.today + timedelta(days=2)
                ).isoformat(),
                "reason": "Test maintenance",
            },
            format="json",
        )

        self.assertEqual(
            self.start_response.status_code,
            status.HTTP_201_CREATED,
        )

    # پایان تعمیر باید دوره را COMPLETED کند و اتاق را فعال کند
    def test_finish_maintenance_completes_period_and_activates_room(self):
        response = self.client.post(
            self.finish_url,
            {},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()

        maintenance = RoomMaintenancePeriod.objects.get(
            room=self.room,
        )

        self.assertTrue(self.room.is_active)

        self.assertEqual(
            maintenance.status,
            RoomMaintenancePeriod.MaintenanceStatus.COMPLETED,
        )

        self.assertEqual(
            maintenance.actual_end_date,
            self.today,
        )

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

    # اگر تعمیر فعال نباشد، پایان تعمیر باید رد شود
    def test_finish_maintenance_rejected_when_no_active_period(self):
        self.client.post(
            self.finish_url,
            {},
            format="json",
        )

        second_response = self.client.post(
            self.finish_url,
            {},
            format="json",
        )

        self.assertEqual(
            second_response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تعمیر برنامه‌ریزی‌شده‌ای که هنوز شروع نشده، قابل پایان دادن نیست
    def test_planned_maintenance_cannot_be_finished(self):
        from datetime import timedelta

        planned_room = Room.objects.create(
            number="703",
            floor=7,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        planned_start_url = reverse(
            "room-start-maintenance",
            args=[planned_room.pk],
        )

        planned_finish_url = reverse(
            "room-finish-maintenance",
            args=[planned_room.pk],
        )

        planned_start = self.today + timedelta(days=5)
        planned_end = self.today + timedelta(days=7)

        response = self.client.post(
            planned_start_url,
            {
                "maintenance_type": "PLANNED",
                "start_date": planned_start.isoformat(),
                "expected_end_date": planned_end.isoformat(),
                "reason": "Future planned maintenance",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        finish_response = self.client.post(
            planned_finish_url,
            {},
            format="json",
        )

        self.assertEqual(
            finish_response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # کاربر غیرمدیر اجازه پایان تعمیر ندارد
    def test_non_manager_cannot_finish_maintenance(self):
        reception = User.objects.create_user(
            username="maintenance_finish_reception",
            password="TestPass!2026",
            role=User.Role.RECEPTION,
        )

        self.client.force_authenticate(user=reception)

        response = self.client.post(
            self.finish_url,
            {},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

class RoomMaintenanceExtendAPITests(APITestCase):

    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone

        self.manager = User.objects.create_user(
            username="maintenance_extend_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        self.room = Room.objects.create(
            number="704",
            floor=7,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.today = timezone.localdate()
        self.current_expected_end = self.today + timedelta(days=2)

        self.start_url = reverse(
            "room-start-maintenance",
            args=[self.room.pk],
        )

        self.extend_url = reverse(
            "room-extend-maintenance",
            args=[self.room.pk],
        )

        self.client.force_authenticate(user=self.manager)

        self.start_response = self.client.post(
            self.start_url,
            {
                "maintenance_type": "UNPLANNED",
                "start_date": self.today.isoformat(),
                "expected_end_date": self.current_expected_end.isoformat(),
                "reason": "Test maintenance",
            },
            format="json",
        )

        self.assertEqual(
            self.start_response.status_code,
            status.HTTP_201_CREATED,
        )

    # تمدید باید تاریخ پایان مورد انتظار را تغییر دهد
    def test_extend_maintenance_updates_expected_end_date(self):
        from datetime import timedelta

        new_end_date = self.today + timedelta(days=5)

        response = self.client.post(
            self.extend_url,
            {"expected_end_date": new_end_date.isoformat()},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        maintenance = RoomMaintenancePeriod.objects.get(room=self.room)

        self.assertEqual(
            maintenance.expected_end_date,
            new_end_date,
        )

        self.assertEqual(
            maintenance.status,
            RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
        )

        self.room.refresh_from_db()
        self.assertFalse(self.room.is_active)

    # رزروهای متداخل پس از تمدید باید گزارش شوند، نه لغو
    def test_extension_reports_conflicting_reservations(self):
        from datetime import timedelta

        guest = Guest.objects.create(
            first_name="Test",
            last_name="ExtensionGuest",
            phone="09123456789",
        )

        reservation = Reservation.objects.create(
            guest=guest,
            room=self.room,
            check_in=self.today + timedelta(days=3),
            check_out=self.today + timedelta(days=6),
            number_of_guests=1,
            status=Reservation.Status.CONFIRMED,
        )

        new_end_date = self.today + timedelta(days=5)

        response = self.client.post(
            self.extend_url,
            {"expected_end_date": new_end_date.isoformat()},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        conflicts = response.data["conflicting_reservations"]

        self.assertEqual(len(conflicts), 1)
        self.assertEqual(
            conflicts[0]["reservation_id"],
            reservation.pk,
        )

        reservation.refresh_from_db()

        self.assertEqual(
            reservation.status,
            Reservation.Status.CONFIRMED,
        )

    # تاریخ جدید باید از تاریخ پایان فعلی دیرتر باشد
    def test_extension_rejects_same_or_earlier_date(self):
        from datetime import timedelta

        invalid_dates = [
            self.current_expected_end,
            self.today + timedelta(days=1),
        ]

        for invalid_date in invalid_dates:
            response = self.client.post(
                self.extend_url,
                {"expected_end_date": invalid_date.isoformat()},
                format="json",
            )

            self.assertEqual(
                response.status_code,
                status.HTTP_400_BAD_REQUEST,
            )

    # بدون تعمیر فعال، تمدید نباید انجام شود
    def test_extension_rejected_without_active_maintenance(self):
        finish_url = reverse(
            "room-finish-maintenance",
            args=[self.room.pk],
        )

        finish_response = self.client.post(
            finish_url,
            {},
            format="json",
        )

        self.assertEqual(
            finish_response.status_code,
            status.HTTP_200_OK,
        )

        response = self.client.post(
            self.extend_url,
            {
                "expected_end_date": (
                    self.today.isoformat()
                ),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # فقط مدیر اجازه تمدید تعمیر دارد
    def test_non_manager_cannot_extend_maintenance(self):
        reception = User.objects.create_user(
            username="maintenance_extend_reception",
            password="TestPass!2026",
            role=User.Role.RECEPTION,
        )

        self.client.force_authenticate(user=reception)

        from datetime import timedelta

        response = self.client.post(
            self.extend_url,
            {
                "expected_end_date": (
                    self.today + timedelta(days=5)
                ).isoformat(),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )


class RoomMaintenanceCancelAPITests(APITestCase):

    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone

        self.manager = User.objects.create_user(
            username="maintenance_cancel_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        self.room = Room.objects.create(
            number="705",
            floor=7,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.today = timezone.localdate()

        self.start_url = reverse(
            "room-start-maintenance",
            args=[self.room.pk],
        )

        self.cancel_url = reverse(
            "room-cancel-maintenance",
            args=[self.room.pk],
        )

        self.client.force_authenticate(user=self.manager)

        # ثبت تعمیر برنامه‌ریزی‌شده در آینده
        self.start_response = self.client.post(
            self.start_url,
            {
                "maintenance_type": "PLANNED",
                "start_date": (
                    self.today + timedelta(days=5)
                ).isoformat(),
                "expected_end_date": (
                    self.today + timedelta(days=7)
                ).isoformat(),
                "reason": "Planned room renovation",
            },
            format="json",
        )

        self.assertEqual(
            self.start_response.status_code,
            status.HTTP_201_CREATED,
        )

    # لغو تعمیر برنامه‌ریزی‌شده باید وضعیت و زمان لغو را ثبت کند
    def test_cancel_planned_maintenance(self):
        response = self.client.post(
            self.cancel_url,
            {},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        maintenance = RoomMaintenancePeriod.objects.get(
            room=self.room,
        )

        self.assertEqual(
            maintenance.status,
            RoomMaintenancePeriod.MaintenanceStatus.CANCELLED,
        )

        self.assertIsNotNone(maintenance.cancelled_at)

        self.room.refresh_from_db()
        self.assertTrue(self.room.is_active)

    # سابقه تعمیر لغوشده باید در دیتابیس باقی بماند
    def test_cancelled_maintenance_remains_in_history(self):
        response = self.client.post(
            self.cancel_url,
            {},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assertTrue(
            RoomMaintenancePeriod.objects.filter(
                room=self.room,
                status=RoomMaintenancePeriod.MaintenanceStatus.CANCELLED,
            ).exists()
        )

    # تعمیر فعال نباید قابل لغو باشد
    def test_in_progress_maintenance_cannot_be_cancelled(self):
        from datetime import timedelta

        immediate_room = Room.objects.create(
            number="706",
            floor=7,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        immediate_start_url = reverse(
            "room-start-maintenance",
            args=[immediate_room.pk],
        )

        immediate_cancel_url = reverse(
            "room-cancel-maintenance",
            args=[immediate_room.pk],
        )

        start_response = self.client.post(
            immediate_start_url,
            {
                "maintenance_type": "UNPLANNED",
                "start_date": self.today.isoformat(),
                "expected_end_date": (
                    self.today + timedelta(days=2)
                ).isoformat(),
                "reason": "Emergency repair",
            },
            format="json",
        )

        self.assertEqual(
            start_response.status_code,
            status.HTTP_201_CREATED,
        )

        response = self.client.post(
            immediate_cancel_url,
            {},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تعمیر تمام‌شده نباید قابل لغو باشد
    def test_completed_maintenance_cannot_be_cancelled(self):
        from datetime import timedelta

        immediate_room = Room.objects.create(
            number="707",
            floor=7,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        immediate_start_url = reverse(
            "room-start-maintenance",
            args=[immediate_room.pk],
        )

        finish_url = reverse(
            "room-finish-maintenance",
            args=[immediate_room.pk],
        )

        cancel_url = reverse(
            "room-cancel-maintenance",
            args=[immediate_room.pk],
        )

        start_response = self.client.post(
            immediate_start_url,
            {
                "maintenance_type": "UNPLANNED",
                "start_date": self.today.isoformat(),
                "expected_end_date": (
                    self.today + timedelta(days=2)
                ).isoformat(),
                "reason": "Completed repair",
            },
            format="json",
        )

        self.assertEqual(
            start_response.status_code,
            status.HTTP_201_CREATED,
        )

        finish_response = self.client.post(
            finish_url,
            {},
            format="json",
        )

        self.assertEqual(
            finish_response.status_code,
            status.HTTP_200_OK,
        )

        response = self.client.post(
            cancel_url,
            {},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # فقط مدیر اجازه لغو تعمیر را دارد
    def test_non_manager_cannot_cancel_maintenance(self):
        reception = User.objects.create_user(
            username="maintenance_cancel_reception",
            password="TestPass!2026",
            role=User.Role.RECEPTION,
        )

        self.client.force_authenticate(user=reception)

        response = self.client.post(
            self.cancel_url,
            {},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تعمیر در روز شروع نباید قابل لغو باشد
    def test_cannot_cancel_maintenance_on_start_date(self):
        maintenance = RoomMaintenancePeriod.objects.get(
            room=self.room,
        )

        # تاریخ شروع تعمیر را به امروز تغییر می‌دهیم
        maintenance.start_date = self.today
        maintenance.save(update_fields=["start_date"])

        response = self.client.post(
            self.cancel_url,
            {},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # سابقه باید همچنان برنامه‌ریزی‌شده باقی بماند
        maintenance.refresh_from_db()

        self.assertEqual(
            maintenance.status,
            RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
        )

        self.assertIsNone(maintenance.cancelled_at)

        # اتاق همچنان فعال می‌ماند
        self.room.refresh_from_db()
        self.assertTrue(self.room.is_active)



class RoomMaintenanceHistoryAPITests(APITestCase):

    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone

        self.manager = User.objects.create_user(
            username="maintenance_history_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        self.room = Room.objects.create(
            number="801",
            floor=8,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.today = timezone.localdate()

        self.history_url = reverse(
            "room-maintenance-history",
            args=[self.room.pk],
        )

        self.client.force_authenticate(user=self.manager)

        # ایجاد یک تعمیر برنامه‌ریزی‌شده
        self.planned = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
            start_date=self.today + timedelta(days=5),
            expected_end_date=self.today + timedelta(days=7),
            reason="Planned maintenance",
            created_by=self.manager,
        )

        # ایجاد یک تعمیر در حال انجام
        self.in_progress = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.UNPLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
            start_date=self.today - timedelta(days=2),
            expected_end_date=self.today + timedelta(days=2),
            actual_start_date=self.today - timedelta(days=2),
            reason="Emergency maintenance",
            created_by=self.manager,
        )

        # ایجاد یک تعمیر تکمیل‌شده
        self.completed = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.UNPLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.COMPLETED,
            start_date=self.today - timedelta(days=10),
            expected_end_date=self.today - timedelta(days=5),
            actual_start_date=self.today - timedelta(days=10),
            actual_end_date=self.today - timedelta(days=6),
            reason="Completed maintenance",
            created_by=self.manager,
        )

        # ایجاد یک تعمیر لغوشده
        self.cancelled = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.CANCELLED,
            start_date=self.today - timedelta(days=20),
            expected_end_date=self.today - timedelta(days=18),
            reason="Cancelled maintenance",
            created_by=self.manager,
            cancelled_at=timezone.now(),
        )

    # تاریخچه باید تمام وضعیت‌های تعمیرات را برگرداند
    def test_history_returns_all_maintenance_statuses(self):
        response = self.client.get(self.history_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        returned_statuses = {
            item["status"]
            for item in response.data
        }

        self.assertEqual(
            returned_statuses,
            {
                RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
                RoomMaintenancePeriod.MaintenanceStatus.COMPLETED,
                RoomMaintenancePeriod.MaintenanceStatus.CANCELLED,
            },
        )

        self.assertEqual(len(response.data), 4)

    # سوابق باید از جدیدترین تاریخ شروع به قدیمی‌ترین مرتب شوند
    def test_history_is_ordered_by_latest_start_date(self):
        response = self.client.get(self.history_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        returned_ids = [
            item["id"]
            for item in response.data
        ]

        expected_ids = [
            self.planned.id,
            self.in_progress.id,
            self.completed.id,
            self.cancelled.id,
        ]

        self.assertEqual(returned_ids, expected_ids)

    # اطلاعات ثبت‌کننده و علت تعمیر باید در تاریخچه وجود داشته باشند
    def test_history_contains_maintenance_details(self):
        response = self.client.get(self.history_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        item = next(
            item
            for item in response.data
            if item["id"] == self.planned.id
        )

        self.assertEqual(
            item["reason"],
            "Planned maintenance",
        )

        self.assertEqual(
            item["created_by"],
            self.manager.id,
        )

        self.assertEqual(
            item["created_by_name"],
            self.manager.username,
        )

    # کاربر غیرمدیر نباید به تاریخچه تعمیرات دسترسی داشته باشد
    def test_non_manager_cannot_view_maintenance_history(self):
        reception = User.objects.create_user(
            username="maintenance_history_reception",
            password="TestPass!2026",
            role=User.Role.RECEPTION,
        )

        self.client.force_authenticate(user=reception)

        response = self.client.get(self.history_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )



# =========================================================
# تست‌های دستور شروع خودکار تعمیرات زمان‌بندی‌شده اتاق‌ها
# =========================================================
class ScheduledRoomMaintenanceCommandTests(TransactionTestCase):

    def setUp(self):
        self.today = date.today()

        self.manager = User.objects.create_user(
            username="scheduled_maintenance_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        self.guest = Guest.objects.create(
            first_name="Scheduled",
            last_name="Guest",
            phone="09120000123",
        )

        self.room = Room.objects.create(
            number="901",
            floor=9,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=150,
            description="Scheduled maintenance test room",
        )

        self.maintenance_period = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
            start_date=self.today,
            expected_end_date=self.today + timedelta(days=3),
            reason="Scheduled maintenance test",
            created_by=self.manager,
        )

    def run_command(self):
        call_command(
            "start_scheduled_room_maintenance",
            stdout=None,
        )

    # شروع تعمیرات در تاریخ مقرر و غیرفعال شدن اتاق
    def test_due_maintenance_starts_and_deactivates_room(self):
        self.run_command()

        self.maintenance_period.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(
            self.maintenance_period.status,
            RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
        )
        self.assertEqual(
            self.maintenance_period.actual_start_date,
            self.today,
        )
        self.assertFalse(self.room.is_active)
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.MAINTENANCE,
        )

    # با شروع تعمیرات، QR قبلی اتاق باید نامعتبر شود
    def test_starting_maintenance_invalidates_previous_qr_nonce(self):
        old_nonce = self.room.qr_nonce

        self.run_command()

        self.room.refresh_from_db()

        self.assertNotEqual(
            self.room.qr_nonce,
            old_nonce,
        )

    # رزرو متداخل نباید به‌صورت خودکار لغو یا منتقل شود
    def test_overlapping_reservation_blocks_maintenance_start(self):
        reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=2),
            number_of_guests=1,
            total_amount=150,
            status=Reservation.Status.CONFIRMED,
        )

        self.run_command()

        self.maintenance_period.refresh_from_db()
        self.room.refresh_from_db()
        reservation.refresh_from_db()

        self.assertEqual(
            self.maintenance_period.status,
            RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
        )
        self.assertTrue(self.room.is_active)
        self.assertEqual(
            reservation.status,
            Reservation.Status.CONFIRMED,
        )

    # در صورت وجود تعارض، مدیر باید اعلان دریافت کند
    def test_blocked_maintenance_notifies_manager(self):
        Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=2),
            number_of_guests=1,
            total_amount=150,
            status=Reservation.Status.PENDING,
        )

        self.run_command()

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                notification_type=Notification.NotificationType.MAINTENANCE,
                title__contains="Room 901",
            ).exists()
        )

    # اجرای مجدد دستور نباید اعلان تکراری برای همان تعارض ایجاد کند
    def test_repeated_command_does_not_duplicate_blocked_notification(self):
        Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=2),
            number_of_guests=1,
            total_amount=150,
            status=Reservation.Status.CONFIRMED,
        )

        self.run_command()
        first_count = Notification.objects.filter(
            recipient=self.manager,
            notification_type=Notification.NotificationType.MAINTENANCE,
        ).count()

        self.run_command()
        second_count = Notification.objects.filter(
            recipient=self.manager,
            notification_type=Notification.NotificationType.MAINTENANCE,
        ).count()

        self.assertEqual(first_count, second_count)

    # اگر مهمان در اتاق حضور داشته باشد، تعمیرات نباید شروع شود
    def test_checked_in_guest_blocks_maintenance_start(self):
        reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=2),
            number_of_guests=1,
            total_amount=300,
            status=Reservation.Status.CHECKED_IN,
        )

        old_nonce = self.room.qr_nonce

        self.run_command()

        self.maintenance_period.refresh_from_db()
        self.room.refresh_from_db()
        reservation.refresh_from_db()

        self.assertEqual(
            self.maintenance_period.status,
            RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
        )
        self.assertTrue(self.room.is_active)
        self.assertEqual(self.room.qr_nonce, old_nonce)
        self.assertEqual(
            reservation.status,
            Reservation.Status.CHECKED_IN,
        )


class RoomMaintenanceCalendarAPITests(APITestCase):

    def setUp(self):
        from datetime import timedelta
        from django.utils import timezone

        self.manager = User.objects.create_user(
            username="maintenance_calendar_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        self.reception = User.objects.create_user(
            username="maintenance_calendar_reception",
            password="TestPass!2026",
            role=User.Role.RECEPTION,
        )

        self.room = Room.objects.create(
            number="802",
            floor=8,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        today = timezone.localdate()

        self.calendar_url = reverse(
            "room-maintenance-calendar",
            args=[self.room.pk],
        )

        # ایجاد یک دوره تعمیر برنامه‌ریزی‌شده
        self.planned = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
            start_date=today + timedelta(days=5),
            expected_end_date=today + timedelta(days=7),
            reason="Planned maintenance",
            created_by=self.manager,
        )

        # ایجاد یک دوره تعمیر در حال اجرا
        self.in_progress = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.UNPLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
            start_date=today - timedelta(days=2),
            expected_end_date=today + timedelta(days=2),
            actual_start_date=today - timedelta(days=2),
            reason="Emergency maintenance",
            created_by=self.manager,
        )

        # ایجاد یک دوره تعمیر تکمیل‌شده
        self.completed = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.UNPLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.COMPLETED,
            start_date=today - timedelta(days=10),
            expected_end_date=today - timedelta(days=5),
            actual_start_date=today - timedelta(days=10),
            actual_end_date=today - timedelta(days=6),
            reason="Completed maintenance",
            created_by=self.manager,
        )

        # ایجاد یک دوره تعمیر لغوشده
        self.cancelled = RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
            status=RoomMaintenancePeriod.MaintenanceStatus.CANCELLED,
            start_date=today - timedelta(days=20),
            expected_end_date=today - timedelta(days=18),
            reason="Cancelled maintenance",
            created_by=self.manager,
            cancelled_at=timezone.now(),
        )

    # مدیر باید بتواند اطلاعات تقویم تعمیرات را مشاهده کند
    def test_manager_can_view_maintenance_calendar(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.calendar_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # پذیرش باید بتواند اطلاعات تقویم تعمیرات را مشاهده کند
    def test_reception_can_view_maintenance_calendar(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.calendar_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # فقط تعمیرات برنامه‌ریزی‌شده و در حال اجرا باید برگردانده شوند
    def test_calendar_returns_only_planned_and_in_progress_periods(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.calendar_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        returned_ids = {
            item["id"]
            for item in response.data
        }

        self.assertEqual(
            returned_ids,
            {self.planned.id, self.in_progress.id},
        )

    # خروجی تقویم باید فقط شامل فیلدهای ضروری باشد
    def test_calendar_returns_only_required_fields(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.calendar_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        expected_fields = {
            "id",
            "maintenance_type",
            "status",
            "start_date",
            "expected_end_date",
        }

        for item in response.data:
            self.assertEqual(set(item.keys()), expected_fields)

    # کاربران احراز هویت‌نشده نباید به تقویم دسترسی داشته باشند
    def test_unauthorized_user_cannot_view_maintenance_calendar(self):
        self.client.force_authenticate(user=None)

        response = self.client.get(self.calendar_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )
