
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User
from rooms.models import Room
from datetime import date
from guests.models import Guest
from reservations.models import Reservation
from maintenance.models import MaintenanceTicket
from housekeeping.models import HousekeepingTask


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

    # تست ۲۲: Asset در حال تعمیر باید وضعیت اتاق را MAINTENANCE کند
    def test_asset_under_maintenance_sets_room_status_to_maintenance(self):
        from rooms.services import refresh_room_status
        from assets.models import Asset

        # ساخت Asset در حال تعمیر در اتاق
        Asset.objects.create(
            code="ROOM-201-AC",
            name="Air Conditioner",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.room,
            status=Asset.Status.UNDER_MAINTENANCE,
        )

        # محاسبه مجدد وضعیت اتاق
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