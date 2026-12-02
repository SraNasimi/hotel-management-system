
from datetime import date, timedelta
from unittest.mock import patch

from django.core.exceptions import ValidationError as DjangoValidationError
from django.test import TestCase
from django.urls import reverse
from django.utils import timezone

from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User
from guests.models import Guest
from rooms.models import Room, RoomMaintenancePeriod
from reservations.models import Reservation
from housekeeping.models import HousekeepingTask
from hotel_timeline.models import TimelineEvent
from inventory.models import InventoryItem
from food_expiry.models import Food, FoodItem, FoodStock
from threading import Event, Thread
from queue import Queue
from django.db import close_old_connections, transaction
from django.db.models.deletion import ProtectedError
from django.test import TransactionTestCase

from django.db import close_old_connections, transaction
from django.test import TransactionTestCase
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier

from django.db import connections

from rest_framework.test import APIClient

from guest_requests.models import GuestRequest
from rooms.qr import create_room_qr_token


# ============================================================
# تست‌های مدل رزرو
# ============================================================

class ReservationModelTests(TestCase):
    """بررسی قوانین تجاری و منطق داخلی مدل رزرو."""

    def setUp(self):
        # ایجاد مهمان و اتاق آزمایشی برای تست‌های مدل
        self.guest = Guest.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09123456789",
        )

        self.room = Room.objects.create(
            number="201",
            floor=2,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=1000000,
            status=Room.RoomStatus.AVAILABLE,
        )

        self.today = date.today()

    def create_reservation(self, **kwargs):
        # ایجاد رزرو با اطلاعات پیش‌فرض برای جلوگیری از تکرار کد
        data = {
            "guest": self.guest,
            "room": self.room,
            "check_in": self.today + timedelta(days=1),
            "check_out": self.today + timedelta(days=3),
            "number_of_guests": 2,
        }
        data.update(kwargs)
        return Reservation.objects.create(**data)

    # بررسی محاسبه مبلغ کل رزرو بر اساس تعداد شب‌ها
    def test_total_amount_is_calculated_from_nights(self):
        reservation = self.create_reservation()

        self.assertEqual(reservation.total_amount, 2000000)

    # بررسی محاسبه مجدد مبلغ پس از تغییر تاریخ خروج
    def test_total_amount_is_recalculated_after_date_change(self):
        reservation = self.create_reservation()

        reservation.check_out = self.today + timedelta(days=5)
        reservation.save()
        reservation.refresh_from_db()

        self.assertEqual(reservation.total_amount, 4000000)

    # بررسی حفظ مبلغ تاریخی رزرو پس از تغییر قیمت اتاق و ویرایش یادداشت
    def test_total_amount_does_not_change_after_room_price_change(self):
        reservation = self.create_reservation()

        self.room.price_per_night = 2000000
        self.room.save()

        reservation.notes = "Updated reservation notes"
        reservation.save()
        reservation.refresh_from_db()

        self.assertEqual(reservation.total_amount, 2000000)

    # بررسی اینکه تاریخ خروج باید بعد از تاریخ ورود باشد
    def test_check_out_must_be_after_check_in(self):
        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=2),
            check_out=self.today,
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    # بررسی ممنوعیت برابر بودن تاریخ ورود و خروج
    def test_check_in_and_check_out_cannot_be_equal(self):
        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today,
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    # بررسی ممنوعیت بیشتر بودن تعداد مهمانان از ظرفیت اتاق
    def test_number_of_guests_cannot_exceed_room_capacity(self):
        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
            number_of_guests=3,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

        # بررسی ممنوعیت تعداد مهمان صفر در سطح مدل
    def test_number_of_guests_must_be_at_least_one(self):
        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
            number_of_guests=0,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    # بررسی مجاز بودن رزرو با تعداد مهمان برابر ظرفیت اتاق
    def test_number_of_guests_equal_to_room_capacity_is_valid(self):
        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
            number_of_guests=2,
        )

        reservation.clean()

    # بررسی ممنوعیت رزرو اتاق در حال نظافت
    def test_room_under_cleaning_cannot_be_reserved(self):
        self.room.status = Room.RoomStatus.CLEANING
        self.room.save()

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    # بررسی ممنوعیت رزرو اتاق در حال تعمیر
    def test_room_under_maintenance_cannot_be_reserved(self):
        self.room.status = Room.RoomStatus.MAINTENANCE
        self.room.save()

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    # بررسی اینکه وضعیت اشغال اتاق به‌تنهایی مانع رزرو برای تاریخ آینده نیست
    def test_occupied_room_can_be_reserved_for_non_overlapping_future_dates(self):
        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save()

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=5),
            check_out=self.today + timedelta(days=7),
            number_of_guests=1,
        )

        reservation.clean()

    # بررسی جلوگیری از رزرو هم‌زمان یک اتاق در بازه‌های متداخل
    def test_overlapping_active_reservation_is_rejected(self):
        self.create_reservation(
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
        )

        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )

        reservation = Reservation(
            guest=another_guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=4),
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    
    # بررسی جلوگیری از تداخل با رزرو تأییدشده
    def test_overlapping_confirmed_reservation_is_rejected(self):
        self.create_reservation(
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
            status=Reservation.Status.CONFIRMED,
        )

        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )

        reservation = Reservation(
            guest=another_guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=4),
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    # بررسی جلوگیری از تداخل با رزرو دارای مهمان حاضر در هتل
    def test_overlapping_checked_in_reservation_is_rejected(self):
        self.create_reservation(
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
            status=Reservation.Status.CHECKED_IN,
        )

        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )

        reservation = Reservation(
            guest=another_guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=4),
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()


    # بررسی مجاز بودن رزروهایی که تاریخ آن‌ها با هم تداخل ندارد
    def test_non_overlapping_reservation_is_allowed(self):
        self.create_reservation(
            check_in=self.today,
            check_out=self.today + timedelta(days=2),
        )

        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )

        reservation = Reservation(
            guest=another_guest,
            room=self.room,
            check_in=self.today + timedelta(days=2),
            check_out=self.today + timedelta(days=4),
            number_of_guests=1,
        )

        reservation.clean()

    # بررسی اینکه رزرو لغوشده مانع رزرو جدید در همان بازه نمی‌شود
    def test_cancelled_reservation_does_not_block_new_reservation(self):
        self.create_reservation(
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
            status=Reservation.Status.CANCELLED,
        )

        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )

        reservation = Reservation(
            guest=another_guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=4),
            number_of_guests=1,
        )

        reservation.clean()

    # بررسی اینکه رزرو خروج‌خورده مانع رزرو جدید در همان بازه نمی‌شود
    def test_checked_out_reservation_does_not_block_new_reservation(self):
        self.create_reservation(
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
            status=Reservation.Status.CHECKED_OUT,
        )

        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )

        reservation = Reservation(
            guest=another_guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=4),
            number_of_guests=1,
        )

        reservation.clean()

    # بررسی اینکه رزرو با خودش به‌عنوان رزرو متداخل مقایسه نمی‌شود
    def test_reservation_does_not_overlap_with_itself(self):
        reservation = self.create_reservation()
        reservation.check_out = self.today + timedelta(days=4)

        reservation.clean()

    # بررسی وضعیت پیش‌فرض رزروهای جدید
    def test_default_status_is_pending(self):
        reservation = self.create_reservation()

        self.assertEqual(
            reservation.status,
            Reservation.Status.PENDING,
        )

    # بررسی تعداد پیش‌فرض مهمانان در صورت مشخص نکردن آن
    def test_default_number_of_guests_is_one(self):
        reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
        )

        self.assertEqual(reservation.number_of_guests, 1)

        # مهمانی که رزرو دارد نباید قابل حذف باشد
    def test_guest_with_reservation_cannot_be_deleted(self):
        reservation = self.create_reservation()

        with self.assertRaises(ProtectedError):
            self.guest.delete()

        self.assertTrue(
            Guest.objects.filter(pk=self.guest.pk).exists()
        )
        self.assertTrue(
            Reservation.objects.filter(pk=reservation.pk).exists()
        )

    # مهمان می‌تواند چند رزرو مستقل داشته باشد
    def test_same_guest_can_have_multiple_reservations(self):
        first = self.create_reservation(
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=3),
        )

        second = self.create_reservation(
            check_in=self.today + timedelta(days=3),
            check_out=self.today + timedelta(days=5),
        )

        self.assertEqual(first.guest_id, second.guest_id)
        self.assertNotEqual(first.pk, second.pk)
        self.assertEqual(
            Reservation.objects.filter(guest=self.guest).count(),
            2,
        )

    def create_maintenance_period(self, status=None):
        manager = User.objects.create_user(
            username="maintenance_test_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        start_date = self.today + timedelta(days=5)
        expected_end_date = self.today + timedelta(days=7)

        if status is None:
            status = RoomMaintenancePeriod.MaintenanceStatus.PLANNED

        actual_start_date = None
        actual_end_date = None
        cancelled_at = None

        if status == RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS:
            actual_start_date = start_date

        elif status == RoomMaintenancePeriod.MaintenanceStatus.COMPLETED:
            actual_start_date = start_date
            actual_end_date = expected_end_date

        elif status == RoomMaintenancePeriod.MaintenanceStatus.CANCELLED:
            cancelled_at = timezone.now()

        return RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
            status=status,
            start_date=start_date,
            expected_end_date=expected_end_date,
            actual_start_date=actual_start_date,
            actual_end_date=actual_end_date,
            reason="Scheduled room maintenance",
            created_by=manager,
            cancelled_at=cancelled_at,
        )

    def test_reservation_overlapping_planned_maintenance_is_rejected(self):
        self.create_maintenance_period(
            RoomMaintenancePeriod.MaintenanceStatus.PLANNED
        )

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=6),
            check_out=self.today + timedelta(days=9),
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    def test_reservation_overlapping_in_progress_maintenance_is_rejected(self):
        self.create_maintenance_period(
            RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS
        )

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=6),
            check_out=self.today + timedelta(days=9),
            number_of_guests=1,
        )

        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    def test_reservation_starting_after_maintenance_end_is_allowed(self):
        self.create_maintenance_period(
            RoomMaintenancePeriod.MaintenanceStatus.PLANNED
        )

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=8),
            check_out=self.today + timedelta(days=10),
            number_of_guests=1,
        )

        reservation.clean()

    def test_reservation_overlapping_cancelled_maintenance_is_allowed(self):
        self.create_maintenance_period(
            RoomMaintenancePeriod.MaintenanceStatus.CANCELLED
        )

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=6),
            check_out=self.today + timedelta(days=9),
            number_of_guests=1,
        )

        reservation.clean()

    def test_reservation_overlapping_completed_maintenance_is_allowed(self):
        self.create_maintenance_period(
            RoomMaintenancePeriod.MaintenanceStatus.COMPLETED
        )

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=6),
            check_out=self.today + timedelta(days=9),
            number_of_guests=1,
        )

        reservation.clean()

# ============================================================
# تست‌های API رزرو
# ============================================================

class ReservationAPITests(APITestCase):
    """بررسی API رزرو، مجوزها، تغییر وضعیت‌ها و تراکنش‌ها."""

    def setUp(self):
        # ایجاد کاربران آزمایشی با نقش‌های مختلف سیستم
        self.manager = User.objects.create_user(
            username="reservation_manager",
            password="TestPass123!",
            role="MANAGER",
        )

        self.reception = User.objects.create_user(
            username="reservation_reception",
            password="TestPass123!",
            role="RECEPTION",
        )

        self.housekeeping = User.objects.create_user(
            username="reservation_housekeeping",
            password="TestPass123!",
            role="HOUSEKEEPING",
        )

        self.maintenance = User.objects.create_user(
            username="reservation_maintenance",
            password="TestPass123!",
            role="MAINTENANCE",
        )

        self.inventory = User.objects.create_user(
            username="reservation_inventory",
            password="TestPass123!",
            role="INVENTORY",
        )

        # ایجاد مهمان و اتاق اصلی تست
        self.guest = Guest.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09123456789",
        )

        self.room = Room.objects.create(
            number="301",
            floor=3,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
            status=Room.RoomStatus.AVAILABLE,
        )

        self.today = date.today()

        # ایجاد رزرو اولیه برای تست عملیات مختلف
        self.reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=3),
            number_of_guests=2,
        )

        self.list_url = reverse("reservation-list")

        self.detail_url = reverse(
            "reservation-detail",
            args=[self.reservation.id],
        )

    def authenticate_as(self, user):
        # احراز هویت کاربر موردنظر برای اجرای درخواست API
        self.client.force_authenticate(user=user)

    def create_guest(self, first_name="Sara"):
        # ایجاد مهمان جدید برای تست رزروهای مستقل
        return Guest.objects.create(
            first_name=first_name,
            last_name="Test",
            phone="09112223344",
        )

    def create_reservation(self, **kwargs):
        # ایجاد رزرو آزمایشی با تاریخ‌های غیرمتداخل به‌صورت پیش‌فرض
        data = {
            "guest": self.guest,
            "room": self.room,
            "check_in": self.today + timedelta(days=5),
            "check_out": self.today + timedelta(days=7),
            "number_of_guests": 1,
        }

        data.update(kwargs)

        return Reservation.objects.create(**data)

    def create_maintenance_period(
        self,
        status=RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
        start_date=None,
        expected_end_date=None,
    ):
        start_date = start_date or self.today
        expected_end_date = (
            expected_end_date or start_date + timedelta(days=2)
        )

        return RoomMaintenancePeriod.objects.create(
            room=self.room,
            maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
            status=status,
            start_date=start_date,
            expected_end_date=expected_end_date,
            actual_start_date=(
                start_date
                if status == RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS
                else None
            ),
            reason="API maintenance test",
            created_by=self.manager,
            cancelled_at=(
                timezone.now()
                if status == RoomMaintenancePeriod.MaintenanceStatus.CANCELLED
                else None
            ),
        )

    def reservation_payload(self, guest=None, room=None, **kwargs):
        # ساخت اطلاعات ورودی معتبر برای درخواست ایجاد رزرو
        data = {
            "guest": (guest or self.create_guest()).id,
            "room": (room or self.room).id,
            "check_in": str(self.today + timedelta(days=10)),
            "check_out": str(self.today + timedelta(days=12)),
            "number_of_guests": 1,
            "notes": "API test reservation",
        }

        data.update(kwargs)

        return data

    # --------------------------------------------------------
    # احراز هویت و مجوزهای دسترسی
    # --------------------------------------------------------

    # بررسی ممنوعیت مشاهده فهرست رزروها برای کاربر احراز هویت‌نشده
    def test_unauthenticated_user_cannot_list_reservations(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی ممنوعیت ایجاد رزرو برای کاربر احراز هویت‌نشده
    def test_unauthenticated_user_cannot_create_reservation(self):
        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی امکان مشاهده فهرست رزروها توسط مدیر
    def test_manager_can_list_reservations(self):
        self.authenticate_as(self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی امکان مشاهده فهرست رزروها توسط پذیرش
    def test_reception_can_list_reservations(self):
        self.authenticate_as(self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی ممنوعیت مشاهده فهرست رزروها توسط خانه‌داری
    def test_housekeeping_cannot_list_reservations(self):
        self.authenticate_as(self.housekeeping)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوعیت مشاهده فهرست رزروها توسط تعمیرات
    def test_maintenance_cannot_list_reservations(self):
        self.authenticate_as(self.maintenance)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوعیت مشاهده فهرست رزروها توسط انبار
    def test_inventory_cannot_list_reservations(self):
        self.authenticate_as(self.inventory)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوعیت ایجاد رزرو توسط خانه‌داری
    def test_housekeeping_cannot_create_reservation(self):
        self.authenticate_as(self.housekeeping)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوعیت ایجاد رزرو توسط تعمیرات
    def test_maintenance_cannot_create_reservation(self):
        self.authenticate_as(self.maintenance)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوعیت ایجاد رزرو توسط انبار
    def test_inventory_cannot_create_reservation(self):
        self.authenticate_as(self.inventory)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # --------------------------------------------------------
    # ایجاد و دریافت رزرو
    # --------------------------------------------------------

    # بررسی امکان ایجاد رزرو توسط پذیرش
    def test_reception_can_create_reservation(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(Reservation.objects.count(), 2)

    # بررسی امکان ایجاد رزرو توسط مدیر
    def test_manager_can_create_reservation(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

    # بررسی ثبت وضعیت PENDING برای رزرو تازه ایجادشده
    def test_created_reservation_has_pending_status(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        reservation = Reservation.objects.get(pk=response.data["id"])

        self.assertEqual(
            reservation.status,
            Reservation.Status.PENDING,
        )

    # بررسی محاسبه صحیح مبلغ رزرو ایجادشده از طریق API
    def test_created_reservation_has_correct_total_amount(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        reservation = Reservation.objects.get(pk=response.data["id"])

        self.assertEqual(reservation.total_amount, 1000000)

    # بررسی ثبت رویداد Timeline پس از ایجاد رزرو
    def test_create_reservation_generates_timeline_event(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertTrue(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.RESERVATION,
                room_number=self.room.number,
            ).exists()
        )

    # بررسی امکان مشاهده جزئیات رزرو توسط مدیر
    def test_manager_can_retrieve_reservation(self):
        self.authenticate_as(self.manager)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی امکان مشاهده جزئیات رزرو توسط پذیرش
    def test_reception_can_retrieve_reservation(self):
        self.authenticate_as(self.reception)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # --------------------------------------------------------
    # اعتبارسنجی اطلاعات ورودی API
    # --------------------------------------------------------

    # بررسی رد درخواست ایجاد رزرو با تاریخ خروج قبل از ورود
    def test_create_reservation_with_invalid_date_is_rejected(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(
                check_in=str(self.today + timedelta(days=5)),
                check_out=str(self.today + timedelta(days=4)),
            ),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد درخواست ایجاد رزرو با تاریخ ورود و خروج یکسان
    def test_create_reservation_with_equal_dates_is_rejected(self):
        self.authenticate_as(self.reception)

        selected_date = self.today + timedelta(days=5)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(
                check_in=str(selected_date),
                check_out=str(selected_date),
            ),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد درخواست رزرو با تعداد مهمان بیشتر از ظرفیت اتاق
    def test_create_reservation_exceeding_room_capacity_is_rejected(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(number_of_guests=3),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد رزرو اتاقی که در وضعیت نظافت قرار دارد
    def test_create_reservation_in_cleaning_room_is_rejected(self):
        self.room.status = Room.RoomStatus.CLEANING
        self.room.save()

        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد رزرو اتاقی که در وضعیت تعمیر قرار دارد
    def test_create_reservation_in_maintenance_room_is_rejected(self):
        self.room.status = Room.RoomStatus.MAINTENANCE
        self.room.save()

        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد رزرو جدید در صورت تداخل با رزرو فعال قبلی
    def test_create_overlapping_reservation_is_rejected(self):
        self.authenticate_as(self.reception)

        another_guest = self.create_guest()

        response = self.client.post(
            self.list_url,
            self.reservation_payload(
                guest=another_guest,
                check_in=str(self.today + timedelta(days=2)),
                check_out=str(self.today + timedelta(days=4)),
            ),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد درخواست ایجاد رزرو با شناسه مهمان نامعتبر
    def test_create_reservation_with_invalid_guest_is_rejected(self):
        self.authenticate_as(self.reception)

        payload = self.reservation_payload()
        payload["guest"] = 999999

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    
    # بررسی رد رزرو جدید در صورت تداخل با رزرو تأییدشده
    def test_create_overlapping_confirmed_reservation_is_rejected(self):
        self.create_reservation(
            status=Reservation.Status.CONFIRMED,
            check_in=self.today + timedelta(days=5),
            check_out=self.today + timedelta(days=7),
        )

        another_guest = self.create_guest()

        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(
                guest=another_guest,
                check_in=str(self.today + timedelta(days=6)),
                check_out=str(self.today + timedelta(days=8)),
            ),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد رزرو جدید در صورت تداخل با رزرو CHECKED_IN
    def test_create_overlapping_checked_in_reservation_is_rejected(self):
        self.create_reservation(
            status=Reservation.Status.CHECKED_IN,
            check_in=self.today + timedelta(days=5),
            check_out=self.today + timedelta(days=7),
        )

        another_guest = self.create_guest()

        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(
                guest=another_guest,
                check_in=str(self.today + timedelta(days=6)),
                check_out=str(self.today + timedelta(days=8)),
            ),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد ایجاد رزرو با شناسه اتاق نامعتبر
    def test_create_reservation_with_invalid_room_is_rejected(self):
        self.authenticate_as(self.reception)

        payload = self.reservation_payload()
        payload["room"] = 999999

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # --------------------------------------------------------
    # ویرایش رزرو
    # --------------------------------------------------------

    # بررسی امکان ویرایش یادداشت رزرو در وضعیت PENDING
    def test_pending_reservation_can_be_updated(self):
        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"notes": "Updated pending reservation"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.notes,
            "Updated pending reservation",
        )

    # بررسی امکان ویرایش رزرو در وضعیت CONFIRMED
    def test_confirmed_reservation_can_be_updated(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"notes": "Updated confirmed reservation"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.notes,
            "Updated confirmed reservation",
        )

    # بررسی ممنوعیت ویرایش رزرو در وضعیت CHECKED_IN
    def test_checked_in_reservation_cannot_be_updated(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"notes": "Invalid update"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوعیت ویرایش رزرو در وضعیت CHECKED_OUT
    def test_checked_out_reservation_cannot_be_updated(self):
        self.reservation.status = Reservation.Status.CHECKED_OUT
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"notes": "Invalid update"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوعیت ویرایش رزرو در وضعیت CANCELLED
    def test_cancelled_reservation_cannot_be_updated(self):
        self.reservation.status = Reservation.Status.CANCELLED
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"notes": "Invalid update"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی حفظ فیلدهای تغییرنیافته در درخواست PATCH
    def test_partial_update_preserves_unchanged_fields(self):
        original_guest = self.reservation.guest
        original_room = self.reservation.room
        original_check_in = self.reservation.check_in
        original_check_out = self.reservation.check_out
        original_number = self.reservation.number_of_guests

        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"notes": "Only notes changed"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(self.reservation.guest, original_guest)
        self.assertEqual(self.reservation.room, original_room)
        self.assertEqual(self.reservation.check_in, original_check_in)
        self.assertEqual(self.reservation.check_out, original_check_out)
        self.assertEqual(
            self.reservation.number_of_guests,
            original_number,
        )

        # بررسی ممنوعیت تغییر مهمان رزرو موجود با درخواست PATCH
    def test_cannot_change_guest_of_existing_reservation_with_patch(self):
        another_guest = self.create_guest(first_name="Reza")

        original_guest_id = self.reservation.guest_id

        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"guest": another_guest.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.guest_id,
            original_guest_id,
        )

    # بررسی ممنوعیت تغییر مهمان رزرو موجود با درخواست PUT
    def test_cannot_change_guest_of_existing_reservation_with_put(self):
        another_guest = self.create_guest(first_name="Reza")

        original_guest_id = self.reservation.guest_id

        self.authenticate_as(self.reception)

        response = self.client.put(
            self.detail_url,
            {
                "guest": another_guest.id,
                "room": self.room.id,
                "check_in": str(self.today + timedelta(days=1)),
                "check_out": str(self.today + timedelta(days=4)),
                "number_of_guests": 2,
                "notes": "Updated reservation",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.guest_id,
            original_guest_id,
        )

    # بررسی رد ویرایش رزرو در صورت ایجاد تداخل تاریخ با رزرو دیگر
    def test_update_to_overlapping_dates_is_rejected(self):
        another_guest = self.create_guest()

        self.create_reservation(
            guest=another_guest,
            check_in=self.today + timedelta(days=5),
            check_out=self.today + timedelta(days=8),
        )

        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {
                "check_in": str(self.today + timedelta(days=6)),
                "check_out": str(self.today + timedelta(days=9)),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.check_in,
            self.today + timedelta(days=1),
        )

    # بررسی امکان ویرایش کامل رزرو PENDING با درخواست PUT
    def test_pending_reservation_can_be_updated_with_put(self):
        self.authenticate_as(self.reception)

        response = self.client.put(
            self.detail_url,
            {
                "guest": self.guest.id,
                "room": self.room.id,
                "check_in": str(self.today + timedelta(days=1)),
                "check_out": str(self.today + timedelta(days=4)),
                "number_of_guests": 2,
                "notes": "Updated using PUT",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.notes,
            "Updated using PUT",
        )

    # بررسی ممنوعیت ویرایش کامل رزرو CHECKED_IN با درخواست PUT
    def test_checked_in_reservation_cannot_be_updated_with_put(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.reception)

        response = self.client.put(
            self.detail_url,
            {
                "guest": self.guest.id,
                "room": self.room.id,
                "check_in": str(self.today + timedelta(days=1)),
                "check_out": str(self.today + timedelta(days=4)),
                "number_of_guests": 2,
                "notes": "Invalid update",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی فقط خواندنی بودن وضعیت و مبلغ رزرو در API
    def test_status_and_total_amount_are_read_only(self):
        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {
                "status": "CHECKED_OUT",
                "total_amount": 1,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.PENDING,
        )

        self.assertEqual(self.reservation.total_amount, 1000000)

    # بررسی فقط خواندنی بودن زمان ایجاد رزرو
    def test_created_at_is_read_only(self):
        original_created_at = self.reservation.created_at

        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"created_at": "2000-01-01T00:00:00Z"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.created_at,
            original_created_at,
        )

    # بررسی ممنوعیت حذف رزرو و حفظ اطلاعات آن در پایگاه داده
    def test_reservation_cannot_be_deleted(self):
        self.authenticate_as(self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.assertTrue(
            Reservation.objects.filter(pk=self.reservation.pk).exists()
        )

    # --------------------------------------------------------
    # تأیید رزرو
    # --------------------------------------------------------

    # بررسی امکان تأیید رزرو PENDING توسط مدیر
    def test_manager_can_confirm_pending_reservation(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

        # بررسی جلوگیری از تأیید رزروی که با دوره تعمیر برنامه‌ریزی‌شده تداخل دارد
    def test_cannot_confirm_reservation_overlapping_planned_maintenance(self):
        self.create_maintenance_period(
            start_date=self.today + timedelta(days=2),
            expected_end_date=self.today + timedelta(days=4),
        )

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )

        # انتظار داریم تأیید رزرو به دلیل تداخل با تعمیر رد شود
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی می‌کنیم وضعیت رزرو همچنان در انتظار تأیید باقی مانده باشد
        self.reservation.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.PENDING,
        )

    # بررسی امکان تأیید رزرو PENDING توسط پذیرش
    def test_reception_can_confirm_pending_reservation(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی ممنوعیت تأیید مجدد رزرو تأییدشده
    def test_confirming_non_pending_reservation_is_rejected(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوعیت تأیید رزرو لغوشده
    def test_cancelled_reservation_cannot_be_confirmed(self):
        self.reservation.status = Reservation.Status.CANCELLED
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ثبت رویداد Timeline پس از تأیید رزرو
    def test_confirm_generates_timeline_event(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assertTrue(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.RESERVATION,
                room_number=self.room.number,
            ).exists()
        )

    # --------------------------------------------------------
    # لغو رزرو
    # --------------------------------------------------------

    # بررسی امکان لغو رزرو PENDING توسط مدیر
    def test_manager_can_cancel_pending_reservation(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CANCELLED,
        )

        self.assertTrue(
            Reservation.objects.filter(pk=self.reservation.pk).exists()
        )

    # بررسی امکان لغو رزرو PENDING توسط پذیرش
    def test_reception_can_cancel_pending_reservation(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی امکان لغو رزرو CONFIRMED
    def test_confirmed_reservation_can_be_cancelled(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CANCELLED,
        )

    # بررسی ممنوعیت لغو رزرو CHECKED_IN
    def test_checked_in_reservation_cannot_be_cancelled(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوعیت لغو مجدد رزرو CANCELLED
    def test_cancelled_reservation_cannot_be_cancelled_again(self):
        self.reservation.status = Reservation.Status.CANCELLED
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    
    # بررسی ثبت رویداد Timeline پس از لغو موفق رزرو
    def test_cancel_generates_timeline_event(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CANCELLED,
        )

        self.assertTrue(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.RESERVATION,
                room_number=self.room.number,
                title="Reservation Cancelled",
            ).exists()
        )

    # بررسی ممنوعیت لغو رزرو CHECKED_OUT
    def test_checked_out_reservation_cannot_be_cancelled(self):
        self.reservation.status = Reservation.Status.CHECKED_OUT
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_OUT,
        )


    # --------------------------------------------------------
    # ورود مهمان
    # --------------------------------------------------------

    # بررسی امکان Check-in رزرو تأییدشده توسط مدیر
    def test_manager_can_check_in_confirmed_reservation(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.check_in = timezone.localdate()
        self.reservation.save(update_fields=["status", "check_in"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_IN,
        )

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.OCCUPIED,
        )

        self.assertTrue(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.CHECK_IN,
                room_number=self.room.number,
            ).exists()
        )

    # بررسی امکان Check-in رزرو تأییدشده توسط پذیرش
    def test_reception_can_check_in_confirmed_reservation(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.check_in = timezone.localdate()
        self.reservation.save(update_fields=["status", "check_in"])

        self.authenticate_as(self.reception)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی ممنوعیت ورود مهمان قبل از تاریخ ورود رزرو
    def test_cannot_check_in_before_reservation_date(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        # انتظار داریم درخواست ورود به دلیل زود بودن رد شود
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی اینکه وضعیت رزرو همچنان تأییدشده باقی مانده است
        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

    # بررسی ممنوعیت ورود مهمان به اتاقی که آماده نیست
    def test_cannot_check_in_when_room_is_not_ready(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.check_in = timezone.localdate()
        self.reservation.save(update_fields=["status", "check_in"])

        # قرار دادن اتاق در وضعیت نظافت
        self.room.status = Room.RoomStatus.CLEANING
        self.room.save(update_fields=["status"])

        # ایجاد تسک نظافت فعال برای اتاق
        HousekeepingTask.objects.create(
            room=self.room,
            assigned_to=self.housekeeping,
            status=HousekeepingTask.Status.IN_PROGRESS,
        )

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        # انتظار داریم ورود مهمان به اتاق آماده‌نشده رد شود
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی اینکه رزرو همچنان تأییدشده باقی مانده است
        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

    # بررسی ممنوعیت ورود مهمان در روز خروج یا پس از انقضای رزرو
    def test_cannot_check_in_on_or_after_checkout_date(self):
        today = timezone.localdate()

        # تأیید رزرو و قرار دادن تاریخ خروج در امروز
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.check_in = today - timedelta(days=2)
        self.reservation.check_out = today
        self.reservation.save(
            update_fields=["status", "check_in", "check_out"]
        )

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        # انتظار داریم ورود در روز خروج رزرو رد شود
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی اینکه وضعیت رزرو تغییر نکرده است
        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

    # بررسی جلوگیری از ورود مهمان در روز شروع تعمیر برنامه‌ریزی‌شده
    def test_cannot_check_in_when_planned_maintenance_starts_today(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.check_in = self.today
        self.reservation.check_out = self.today + timedelta(days=2)
        self.reservation.save(
            update_fields=["status", "check_in", "check_out"]
        )

        # ثبت دوره تعمیر که از امروز آغاز می‌شود
        self.create_maintenance_period(
            start_date=self.today,
            expected_end_date=self.today + timedelta(days=2),
        )

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        # انتظار داریم ورود مهمان به دلیل شروع تعمیر رد شود
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی می‌کنیم وضعیت رزرو همچنان تأییدشده باقی مانده باشد
        self.reservation.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

    # جلوگیری از ورود مهمان وقتی تعمیرات در میانه مدت اقامت شروع می‌شود
    def test_cannot_check_in_when_maintenance_starts_during_stay(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.check_in = self.today
        self.reservation.check_out = self.today + timedelta(days=6)
        self.reservation.save(
            update_fields=["status", "check_in", "check_out"]
        )

        # تعمیرات دو روز بعد از ورود مهمان شروع می‌شود
        self.create_maintenance_period(
            start_date=self.today + timedelta(days=2),
            expected_end_date=self.today + timedelta(days=4),
        )

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        # ورود باید به دلیل تداخل تعمیرات با مدت اقامت رد شود
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # وضعیت رزرو باید همچنان تأییدشده باقی بماند
        self.reservation.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

    # بررسی امکان ورود مهمان پس از لغو دوره تعمیر برنامه‌ریزی‌شده
    def test_cancelled_maintenance_does_not_block_check_in(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.check_in = self.today
        self.reservation.check_out = self.today + timedelta(days=2)
        self.reservation.save(
            update_fields=["status", "check_in", "check_out"]
        )

        # ثبت دوره تعمیری که قبلاً لغو شده است
        self.create_maintenance_period(
            status=RoomMaintenancePeriod.MaintenanceStatus.CANCELLED,
            start_date=self.today,
            expected_end_date=self.today + timedelta(days=2),
        )

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        # انتظار داریم پس از لغو تعمیر، ورود مهمان با موفقیت انجام شود
        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

    # بررسی ممنوعیت Check-in رزرو PENDING
    def test_pending_reservation_cannot_check_in(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوعیت Check-in رزرو لغوشده
    def test_cancelled_reservation_cannot_check_in(self):
        self.reservation.status = Reservation.Status.CANCELLED
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوعیت Check-in مجدد رزرو CHECKED_OUT
    def test_checked_out_reservation_cannot_check_in_again(self):
        self.reservation.status = Reservation.Status.CHECKED_OUT
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # --------------------------------------------------------
    # خروج مهمان
    # --------------------------------------------------------

    # بررسی امکان Check-out مهمان و ایجاد تسک نظافت اتاق
    def test_manager_can_check_out_guest(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_OUT,
        )

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.CLEANING,
        )

        self.assertTrue(
            HousekeepingTask.objects.filter(
                room=self.room,
                status=HousekeepingTask.Status.PENDING,
            ).exists()
        )

        self.assertTrue(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.CHECK_OUT,
                room_number=self.room.number,
            ).exists()
        )

    # بررسی امکان Check-out مهمان توسط پذیرش
    def test_reception_can_check_out_guest(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        self.authenticate_as(self.reception)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی ممنوعیت Check-out رزرو PENDING
    def test_pending_reservation_cannot_check_out(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوعیت Check-out مجدد رزرو CHECKED_OUT
    def test_checked_out_reservation_cannot_check_out_again(self):
        self.reservation.status = Reservation.Status.CHECKED_OUT
        self.reservation.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # اگر تسک قبلی تکمیل شده باشد، خروج مهمان باید تسک جدید بسازد
    def test_check_out_creates_new_task_when_previous_task_is_completed(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        HousekeepingTask.objects.create(
            room=self.room,
            assigned_to=self.housekeeping,
            status=HousekeepingTask.Status.COMPLETED,
        )

        initial_count = HousekeepingTask.objects.filter(
            room=self.room
        ).count()

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse(
                "reservation-check-out",
                args=[self.reservation.id],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            HousekeepingTask.objects.filter(
                room=self.room
            ).count(),
            initial_count + 1,
        )

        self.assertTrue(
            HousekeepingTask.objects.filter(
                room=self.room,
                status=HousekeepingTask.Status.PENDING,
            ).exists()
        )

    # --------------------------------------------------------
    # بررسی Rollback تراکنش‌ها
    # --------------------------------------------------------

        # بررسی بازگشت وضعیت رزرو و اتاق در صورت شکست ارسال اعلان Check-in
    @patch(
        "reservations.models.notify_managers_and_reception",
        side_effect=RuntimeError("Simulated notification failure"),
    )
    def test_check_in_rolls_back_when_notification_fails(
        self,
        mocked_notification,
    ):
        # تأیید رزرو و تنظیم تاریخ ورود برای امروز
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.check_in = self.today
        self.reservation.save(
            update_fields=["status", "check_in"]
        )

        self.authenticate_as(self.manager)

        # شبیه‌سازی خطا هنگام ارسال اعلان و بررسی وقوع آن
        with self.assertRaises(RuntimeError):
            self.client.post(
                reverse(
                    "reservation-check-in",
                    args=[self.reservation.id],
                )
            )

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()

        # بررسی بازگشت وضعیت رزرو به حالت تأییدشده
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

        # بررسی بازگشت وضعیت اتاق به حالت آماده
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

    # بررسی بازگشت وضعیت رزرو، اتاق و تسک نظافت در صورت شکست Timeline خروج
    @patch(
        "reservations.models.create_timeline_event",
        side_effect=RuntimeError("Simulated timeline failure"),
    )
    def test_check_out_rolls_back_when_timeline_fails(
        self,
        mocked_timeline,
    ):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        self.authenticate_as(self.manager)

        with self.assertRaises(RuntimeError):
            self.client.post(
                reverse(
                    "reservation-check-out",
                    args=[self.reservation.id],
                )
            )

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_IN,
        )

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.OCCUPIED,
        )

        self.assertFalse(
            HousekeepingTask.objects.filter(
                room=self.room,
                status=HousekeepingTask.Status.PENDING,
            ).exists()
        )

    # بررسی عدم ذخیره وضعیت تأیید در صورت شکست ثبت Timeline
    @patch(
        "reservations.views.create_timeline_event",
        side_effect=RuntimeError("Simulated timeline failure"),
    )
    def test_confirm_rolls_back_when_timeline_fails(
        self,
        mocked_timeline,
    ):
        self.authenticate_as(self.manager)

        with self.assertRaises(RuntimeError):
            self.client.post(
                reverse("reservation-confirm", args=[self.reservation.id])
            )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.PENDING,
        )

    # بررسی عدم ذخیره لغو رزرو در صورت شکست ثبت Timeline
    @patch(
        "reservations.views.create_timeline_event",
        side_effect=RuntimeError("Simulated timeline failure"),
    )
    def test_cancel_rolls_back_when_timeline_fails(
        self,
        mocked_timeline,
    ):
        self.authenticate_as(self.manager)

        with self.assertRaises(RuntimeError):
            self.client.post(
                reverse("reservation-cancel", args=[self.reservation.id])
            )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.PENDING,
        )

    # بررسی حذف رزرو تازه ایجادشده از پایگاه داده در صورت شکست Timeline
    @patch(
        "reservations.views.create_timeline_event",
        side_effect=RuntimeError("Simulated timeline failure"),
    )
    def test_create_rolls_back_when_timeline_fails(
        self,
        mocked_timeline,
    ):
        self.authenticate_as(self.reception)

        initial_count = Reservation.objects.count()

        with self.assertRaises(RuntimeError):
            self.client.post(
                self.list_url,
                self.reservation_payload(),
                format="json",
            )

        self.assertEqual(
            Reservation.objects.count(),
            initial_count,
        )

    # --------------------------------------------------------
    # بررسی عملیات ناموفق و عدم ایجاد داده اضافی
    # --------------------------------------------------------

    # بررسی عدم ثبت رویداد Check-in برای رزروی که ورود آن ناموفق است
    def test_failed_check_in_does_not_create_timeline_event(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertFalse(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.CHECK_IN,
                room_number=self.room.number,
            ).exists()
        )

    # بررسی عدم ایجاد تسک نظافت برای رزروی که خروج آن ناموفق است
    def test_failed_check_out_does_not_create_housekeeping_task(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertFalse(
            HousekeepingTask.objects.filter(
                room=self.room,
                status=HousekeepingTask.Status.PENDING,
            ).exists()
        )

    # بررسی ثابت ماندن وضعیت رزرو پس از Check-in ناموفق
    def test_failed_check_in_keeps_reservation_status_unchanged(self):
        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.PENDING,
        )

    # بررسی ثابت ماندن وضعیت اتاق پس از Check-out ناموفق
    def test_failed_check_out_keeps_room_status_unchanged(self):
        original_status = self.room.status

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.room.refresh_from_db()

        self.assertEqual(
            self.room.status,
            original_status,
        )

    # --------------------------------------------------------
    # بررسی محدودیت دسترسی به عملیات تغییر وضعیت
    # --------------------------------------------------------

    # بررسی ممنوعیت تأیید رزرو توسط خانه‌داری
    def test_housekeeping_cannot_confirm_reservation(self):
        self.authenticate_as(self.housekeeping)

        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوعیت لغو رزرو توسط تعمیرات
    def test_maintenance_cannot_cancel_reservation(self):
        self.authenticate_as(self.maintenance)

        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوعیت Check-in توسط انبار
    def test_inventory_cannot_check_in_guest(self):
        self.authenticate_as(self.inventory)

        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوعیت Check-out توسط خانه‌داری
    def test_housekeeping_cannot_check_out_guest(self):
        self.authenticate_as(self.housekeeping)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )


    # بررسی جلوگیری از ایجاد تسک نظافت تکراری هنگام وجود تسک در حال انجام
    def test_check_out_does_not_create_duplicate_task_when_task_is_in_progress(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        HousekeepingTask.objects.create(
            room=self.room,
            assigned_to=self.housekeeping,
            status=HousekeepingTask.Status.IN_PROGRESS,
        )

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assertEqual(
            HousekeepingTask.objects.filter(
                room=self.room,
                status__in=[
                    HousekeepingTask.Status.PENDING,
                    HousekeepingTask.Status.IN_PROGRESS,
                ],
            ).count(),
            1,
        )

        # بررسی رد ایجاد رزرو با تعداد مهمان صفر
    def test_create_reservation_with_zero_guests_is_rejected(self):
        self.authenticate_as(self.reception)

        response = self.client.post(
            self.list_url,
            self.reservation_payload(number_of_guests=0),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی رد ویرایش رزرو با تعداد مهمان صفر
    def test_update_reservation_with_zero_guests_is_rejected(self):
        self.authenticate_as(self.reception)

        response = self.client.patch(
            self.detail_url,
            {"number_of_guests": 0},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reservation.refresh_from_db()

        self.assertEqual(
            self.reservation.number_of_guests,
            2,
        )
        # بررسی جلوگیری از ایجاد تسک نظافت تکراری هنگام وجود تسک در انتظار
    def test_check_out_does_not_create_duplicate_task_when_task_is_pending(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        HousekeepingTask.objects.create(
            room=self.room,
            assigned_to=self.housekeeping,
            status=HousekeepingTask.Status.PENDING,
        )

        self.authenticate_as(self.manager)

        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assertEqual(
            HousekeepingTask.objects.filter(
                room=self.room,
                status__in=[
                    HousekeepingTask.Status.PENDING,
                    HousekeepingTask.Status.IN_PROGRESS,
                ],
            ).count(),
            1,
        )
    # --------------------------------------------------------
    # تطبیق مهمان هنگام ایجاد رزرو
    # --------------------------------------------------------

    def guest_data_payload(self, **overrides):
        data = {
            "first_name": "Reza",
            "last_name": "Mohammadi",
            "phone": "09125556677",
            "email": "reza@example.com",
            "national_id": "1234567890",
            "nationality": "Iranian",
            "notes": "Guest created through reservation",
        }
        data.update(overrides)
        return data

    # بررسی ایجاد مهمان جدید هنگام ثبت رزرو با اطلاعات مهمان
    def test_create_reservation_creates_new_guest_from_guest_data(self):
        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()

        payload = self.reservation_payload(guest=self.guest)
        payload.pop("guest")
        payload["guest_data"] = self.guest_data_payload()

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Guest.objects.count(), initial_guest_count + 1)

        reservation = Reservation.objects.get(pk=response.data["id"])
        guest = reservation.guest

        self.assertEqual(guest.first_name, "Reza")
        self.assertEqual(guest.last_name, "Mohammadi")
        self.assertEqual(guest.national_id, "1234567890")

    # بررسی اتصال رزرو جدید به مهمان قبلی بر اساس کد ملی
    def test_create_reservation_reuses_guest_by_national_id(self):
        existing_guest = Guest.objects.create(
            first_name="Reza",
            last_name="Mohammadi",
            phone="09125556677",
            national_id="1234567890",
        )

        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()

        payload = self.reservation_payload(guest=self.guest)
        payload.pop("guest")
        payload["guest_data"] = self.guest_data_payload(
            first_name="Different",
            last_name="Name",
            phone="09129999999",
        )

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Guest.objects.count(), initial_guest_count)

        reservation = Reservation.objects.get(pk=response.data["id"])

        self.assertEqual(reservation.guest_id, existing_guest.id)

        existing_guest.refresh_from_db()
        self.assertEqual(existing_guest.first_name, "Reza")
        self.assertEqual(existing_guest.phone, "09125556677")

    # بررسی تطبیق مهمان بر اساس نام، نام خانوادگی و تلفن در نبود کد ملی
    def test_create_reservation_reuses_guest_without_national_id(self):
        existing_guest = Guest.objects.create(
            first_name="Reza",
            last_name="Mohammadi",
            phone="09125556677",
        )

        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()

        payload = self.reservation_payload(guest=self.guest)
        payload.pop("guest")
        payload["guest_data"] = self.guest_data_payload(
            national_id="",
            email="",
            nationality="",
            notes="",
        )

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Guest.objects.count(), initial_guest_count)

        reservation = Reservation.objects.get(pk=response.data["id"])

        self.assertEqual(reservation.guest_id, existing_guest.id)

    # بررسی رد تطبیق در صورت وجود چند مهمان با کد ملی یکسان
    def test_create_reservation_rejects_ambiguous_national_id(self):
        Guest.objects.create(
            first_name="First",
            last_name="Guest",
            phone="09121111111",
            national_id="1234567890",
        )

        Guest.objects.create(
            first_name="Second",
            last_name="Guest",
            phone="09122222222",
            national_id="1234567890",
        )

        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()
        initial_reservation_count = Reservation.objects.count()

        payload = self.reservation_payload(guest=self.guest)
        payload.pop("guest")
        payload["guest_data"] = self.guest_data_payload()

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Guest.objects.count(), initial_guest_count)
        self.assertEqual(
            Reservation.objects.count(),
            initial_reservation_count,
        )

    # بررسی عدم باقی ماندن مهمان جدید در صورت شکست ثبت رزرو
    def test_new_guest_is_rolled_back_when_reservation_creation_fails(self):
        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()
        initial_reservation_count = Reservation.objects.count()

        payload = self.reservation_payload(
            guest=self.guest,
            number_of_guests=3,
        )
        payload.pop("guest")
        payload["guest_data"] = self.guest_data_payload()

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertEqual(Guest.objects.count(), initial_guest_count)
        self.assertEqual(
            Reservation.objects.count(),
            initial_reservation_count,
        )

    # بررسی Rollback مهمان جدید در صورت شکست ثبت رویداد Timeline
    @patch(
        "reservations.views.create_timeline_event",
        side_effect=RuntimeError("Simulated timeline failure"),
    )
    def test_new_guest_rolls_back_when_timeline_creation_fails(
        self,
        mocked_timeline,
    ):
        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()
        initial_reservation_count = Reservation.objects.count()

        payload = self.reservation_payload(guest=self.guest)
        payload.pop("guest")
        payload["guest_data"] = self.guest_data_payload()

        with self.assertRaises(RuntimeError):
            self.client.post(
                self.list_url,
                payload,
                format="json",
            )

        self.assertEqual(Guest.objects.count(), initial_guest_count)
        self.assertEqual(
            Reservation.objects.count(),
            initial_reservation_count,
        )


        # اگر کد ملی داده شده و تطبیقی پیدا نشود،
    # نباید با نام و تلفن به مهمان دیگری متصل شود
    def test_national_id_mismatch_does_not_fallback_to_name_and_phone(self):
        existing_guest = Guest.objects.create(
            first_name="Reza",
            last_name="Mohammadi",
            phone="09125556677",
            national_id="1111111111",
        )

        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()

        payload = self.reservation_payload(guest=self.guest)
        payload.pop("guest")
        payload["guest_data"] = self.guest_data_payload(
            national_id="2222222222",
        )

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        self.assertEqual(
            Guest.objects.count(),
            initial_guest_count + 1,
        )

        reservation = Reservation.objects.get(pk=response.data["id"])

        self.assertNotEqual(
            reservation.guest_id,
            existing_guest.pk,
        )

        self.assertEqual(
            reservation.guest.national_id,
            "2222222222",
        )

    # ارسال هم‌زمان guest و guest_data باید رد شود
    def test_create_rejects_guest_and_guest_data_together(self):
        self.authenticate_as(self.reception)

        initial_count = Reservation.objects.count()

        payload = self.reservation_payload(guest=self.guest)
        payload["guest_data"] = self.guest_data_payload()

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(
            Reservation.objects.count(),
            initial_count,
        )

    # guest_data باید حتماً یک object باشد
    def test_create_rejects_non_object_guest_data(self):
        self.authenticate_as(self.reception)

        payload = self.reservation_payload(guest=self.guest)
        payload["guest_data"] = "invalid guest data"

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # اطلاعات ناقص مهمان نباید باعث ایجاد رزرو شود
    def test_create_rejects_invalid_guest_data(self):
        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()
        initial_reservation_count = Reservation.objects.count()

        payload = self.reservation_payload(guest=self.guest)
        payload.pop("guest")
        payload["guest_data"] = {
            "first_name": "Reza",
        }

        response = self.client.post(
            self.list_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.assertEqual(
            Guest.objects.count(),
            initial_guest_count,
        )
        self.assertEqual(
            Reservation.objects.count(),
            initial_reservation_count,
        )

    # بررسی رد شماره تلفن نامعتبر هنگام ایجاد رزرو با guest_data
    def test_create_reservation_rejects_invalid_guest_phone(self):
        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()
        initial_reservation_count = Reservation.objects.count()

        invalid_phones = [
            "0912000000",       # 10 رقم
            "091200000000",     # 12 رقم
            "09120abc000",      # حروف
            "09120 00000",      # فاصله
            "+989120000000",    # علامت و فرمت نامعتبر
            " 09120000000 ",  # فاصله در ابتدا و انتهای شماره
            "09120000000 ",   # فاصله در انتهای شماره
        ]

        for index, phone in enumerate(invalid_phones):
            with self.subTest(phone=phone):
                payload = self.reservation_payload(guest=self.guest)
                payload.pop("guest")
                payload["guest_data"] = self.guest_data_payload(
                    phone=phone,
                    national_id="",
                )

                response = self.client.post(
                    self.list_url,
                    payload,
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

                # اطلاعات نامعتبر نباید مهمان یا رزرو جدید ایجاد کند
                self.assertEqual(
                    Guest.objects.count(),
                    initial_guest_count,
                )
                self.assertEqual(
                    Reservation.objects.count(),
                    initial_reservation_count,
                )

    # بررسی رد کد ملی نامعتبر هنگام ایجاد رزرو با guest_data
    def test_create_reservation_rejects_invalid_guest_national_id(self):
        self.authenticate_as(self.reception)

        initial_guest_count = Guest.objects.count()
        initial_reservation_count = Reservation.objects.count()

        invalid_national_ids = [
            "123456789",        # 9 رقم
            "12345678901",      # 11 رقم
            "12345abc90",       # حروف
            "12345 7890",       # فاصله
            " 1234567890 ",  # فاصله در ابتدا و انتهای کد ملی
            "1234567890 ",   # فاصله در انتهای کد ملی
        ]

        for index, national_id in enumerate(invalid_national_ids):
            with self.subTest(national_id=national_id):
                payload = self.reservation_payload(guest=self.guest)
                payload.pop("guest")
                payload["guest_data"] = self.guest_data_payload(
                    phone=f"0913000000{index}",
                    national_id=national_id,
                )

                response = self.client.post(
                    self.list_url,
                    payload,
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

                # اطلاعات نامعتبر نباید مهمان یا رزرو جدید ایجاد کند
                self.assertEqual(
                    Guest.objects.count(),
                    initial_guest_count,
                )
                self.assertEqual(
                    Reservation.objects.count(),
                    initial_reservation_count,
                )

    # بررسی اینکه ایجاد رزرو جدید برای اتاق غیرفعال امکان‌پذیر نباشد
    def test_cannot_create_reservation_for_inactive_room(self):
        self.authenticate_as(self.reception)

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        response = self.client.post(
            self.list_url,
            self.reservation_payload(),
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی اینکه اتاق رزرو موجود را نتوان به اتاق غیرفعال تغییر داد
    def test_cannot_change_reservation_room_to_inactive_room(self):
        self.authenticate_as(self.reception)

        inactive_room = Room.objects.create(
            number="999",
            floor=9,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
            is_active=False,
        )

        response = self.client.patch(
            self.detail_url,
            {"room": inactive_room.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی اینکه ویرایش یادداشت رزرو قدیمی اتاق غیرفعال همچنان مجاز باشد
    def test_can_update_notes_for_existing_reservation_in_inactive_room(self):
        self.authenticate_as(self.reception)

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        response = self.client.patch(
            self.detail_url,
            {"notes": "Updated notes"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            response.data["notes"],
            "Updated notes",
        )

        # بررسی اینکه تغییر تاریخ رزرو در اتاق غیرفعال مجاز نباشد
    def test_cannot_change_reservation_dates_in_inactive_room(self):
        self.authenticate_as(self.reception)

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        response = self.client.patch(
            self.detail_url,
            {"check_out": "2027-01-15"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوعیت مشاهده جزئیات رزرو توسط کاربر احراز هویت‌نشده
    def test_unauthenticated_user_cannot_retrieve_reservation(self):
        response = self.client.get(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی ممنوعیت مشاهده جزئیات رزرو توسط نقش‌های غیرمجاز
    def test_non_authorized_roles_cannot_retrieve_reservation(self):
        for user in [
            self.housekeeping,
            self.maintenance,
            self.inventory,
        ]:
            with self.subTest(role=user.role):
                self.authenticate_as(user)

                response = self.client.get(self.detail_url)

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

    # بررسی ممنوعیت ویرایش رزرو توسط نقش‌های غیرمجاز
    def test_non_authorized_roles_cannot_update_reservation(self):
        for user in [
            self.housekeeping,
            self.maintenance,
            self.inventory,
        ]:
            with self.subTest(role=user.role):
                self.authenticate_as(user)

                response = self.client.patch(
                    self.detail_url,
                    {"notes": "Unauthorized update"},
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

    # بررسی ممنوعیت عملیات تأیید رزرو برای نقش‌های غیرمجاز
    def test_non_authorized_roles_cannot_confirm_reservation(self):
        for user in [
            self.housekeeping,
            self.maintenance,
            self.inventory,
        ]:
            with self.subTest(role=user.role):
                self.authenticate_as(user)

                response = self.client.post(
                    reverse(
                        "reservation-confirm",
                        args=[self.reservation.id],
                    )
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

    # بررسی ممنوعیت عملیات لغو رزرو برای نقش‌های غیرمجاز
    def test_non_authorized_roles_cannot_cancel_reservation(self):
        for user in [
            self.housekeeping,
            self.maintenance,
            self.inventory,
        ]:
            with self.subTest(role=user.role):
                self.authenticate_as(user)

                response = self.client.post(
                    reverse(
                        "reservation-cancel",
                        args=[self.reservation.id],
                    )
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

    # بررسی ممنوعیت Check-in برای نقش‌های غیرمجاز
    def test_non_authorized_roles_cannot_check_in_guest(self):
        for user in [
            self.housekeeping,
            self.maintenance,
            self.inventory,
        ]:
            with self.subTest(role=user.role):
                self.authenticate_as(user)

                response = self.client.post(
                    reverse(
                        "reservation-check-in",
                        args=[self.reservation.id],
                    )
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

    # بررسی ممنوعیت Check-out برای نقش‌های غیرمجاز
    def test_non_authorized_roles_cannot_check_out_guest(self):
        for user in [
            self.housekeeping,
            self.maintenance,
            self.inventory,
        ]:
            with self.subTest(role=user.role):
                self.authenticate_as(user)

                response = self.client.post(
                    reverse(
                        "reservation-check-out",
                        args=[self.reservation.id],
                    )
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

class ReservationConcurrencyTests(TransactionTestCase):
    """
    بررسی هم‌زمانی عملیات رزرو و درخواست عمومی مهمان.

    این تست‌ها برای PostgreSQL طراحی شده‌اند؛ زیرا به
    select_for_update و قفل‌گذاری واقعی ردیف‌ها نیاز دارند.
    """

    def setUp(self):
        self.manager = User.objects.create_user(
            username="reservation_concurrency_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.guest = Guest.objects.create(
            first_name="Concurrency",
            last_name="Test",
            phone="09120000000",
        )

        self.room = Room.objects.create(
            number="999",
            floor=9,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
            status=Room.RoomStatus.AVAILABLE,
        )

        self.today = date.today()
        self.qr_token = create_room_qr_token(self.room)

        self.public_url = reverse("public-guest-request")

    def require_row_lock_support(self):
        if not connections["default"].features.has_select_for_update:
            self.skipTest(
                "These concurrency tests require select_for_update support."
            )

    def create_reservation(self, **kwargs):
        data = {
            "guest": self.guest,
            "room": self.room,
            "check_in": self.today - timedelta(days=1),
            "check_out": self.today + timedelta(days=2),
            "number_of_guests": 1,
            "status": Reservation.Status.CHECKED_IN,
        }

        data.update(kwargs)

        return Reservation.objects.create(**data)

    def public_request_payload(self):
        return {
            "room_id": self.room.pk,
            "qr_token": self.qr_token,
            "request_type": GuestRequest.RequestType.SUPPLIES,
            "description": "Please bring two towels.",
        }

    def concurrent_api_request(
        self,
        barrier,
        url,
        method="post",
        user_id=None,
        data=None,
    ):
        """
        اجرای درخواست API در یک اتصال مستقل دیتابیس.

        هر دو Thread قبل از ارسال درخواست منتظر می‌مانند
        تا عملیات تقریباً هم‌زمان شروع شود.
        """
        close_old_connections()

        try:
            # جلوگیری از انتظار نامحدود برای قفل دیتابیس
            with connections["default"].cursor() as cursor:
                cursor.execute("SET lock_timeout = '8s'")

            client = APIClient()

            if user_id is not None:
                user = User.objects.get(pk=user_id)
                client.force_authenticate(user=user)

            barrier.wait(timeout=15)

            request_method = getattr(client, method)

            response = request_method(
                url,
                data or {},
                format="json",
            )

            return response.status_code

        finally:
            close_old_connections()

    def run_concurrent_requests(self, first_request, second_request):
        """
        اجرای دو درخواست مستقل و دریافت نتیجه هر دو.
        """
        barrier = Barrier(2)

        with ThreadPoolExecutor(max_workers=2) as executor:
            first_future = executor.submit(
                self.concurrent_api_request,
                barrier,
                **first_request,
            )

            second_future = executor.submit(
                self.concurrent_api_request,
                barrier,
                **second_request,
            )

            first_status = first_future.result(timeout=25)
            second_status = second_future.result(timeout=25)

        return first_status, second_status

    # --------------------------------------------------------
    # تست قبلی: جلوگیری از رزروهای هم‌پوشان
    # --------------------------------------------------------

    def test_room_lock_prevents_concurrent_overlapping_reservations(self):
        self.require_row_lock_support()

        room_locked = Event()
        second_attempting_lock = Event()
        second_acquired_lock = Event()
        release_first = Event()
        results = Queue()

        def first_request():
            close_old_connections()

            try:
                with transaction.atomic():
                    room = Room.objects.select_for_update().get(
                        pk=self.room.pk
                    )

                    room_locked.set()

                    if not release_first.wait(timeout=15):
                        raise TimeoutError(
                            "First transaction timed out."
                        )

                    reservation = Reservation(
                        guest_id=self.guest.pk,
                        room=room,
                        check_in=self.today + timedelta(days=1),
                        check_out=self.today + timedelta(days=3),
                        number_of_guests=1,
                    )

                    reservation.full_clean()
                    reservation.save()

                results.put("first_created")

            except Exception as error:
                results.put(error)

            finally:
                close_old_connections()

        def second_request():
            close_old_connections()

            try:
                if not room_locked.wait(timeout=10):
                    raise TimeoutError(
                        "First transaction did not acquire the room lock."
                    )

                with transaction.atomic():
                    second_attempting_lock.set()

                    room = Room.objects.select_for_update().get(
                        pk=self.room.pk
                    )

                    second_acquired_lock.set()

                    reservation = Reservation(
                        guest_id=self.guest.pk,
                        room=room,
                        check_in=self.today + timedelta(days=2),
                        check_out=self.today + timedelta(days=4),
                        number_of_guests=1,
                    )

                    try:
                        reservation.full_clean()

                    except DjangoValidationError:
                        results.put("overlap_rejected")

                    else:
                        reservation.save()
                        results.put("second_created")

            except Exception as error:
                results.put(error)

            finally:
                close_old_connections()

        first = Thread(target=first_request)
        second = Thread(target=second_request)

        first.start()
        second.start()

        try:
            self.assertTrue(
                room_locked.wait(timeout=10),
                "First transaction did not lock the room.",
            )

            self.assertTrue(
                second_attempting_lock.wait(timeout=10),
                "Second transaction did not attempt to lock the room.",
            )

            self.assertFalse(
                second_acquired_lock.wait(timeout=0.5),
                "Second transaction acquired the lock too early.",
            )

        finally:
            release_first.set()

        first.join(timeout=20)
        second.join(timeout=20)

        self.assertFalse(first.is_alive())
        self.assertFalse(second.is_alive())

        outcomes = [
            results.get(timeout=3),
            results.get(timeout=3),
        ]

        self.assertIn("first_created", outcomes)
        self.assertIn("overlap_rejected", outcomes)
        self.assertNotIn("second_created", outcomes)

        active_reservations = Reservation.objects.filter(
            room=self.room,
            status__in=[
                Reservation.Status.PENDING,
                Reservation.Status.CONFIRMED,
                Reservation.Status.CHECKED_IN,
            ],
        )

        self.assertEqual(active_reservations.count(), 1)

    # --------------------------------------------------------
    # تست هم‌زمانی ویرایش رزرو با درخواست عمومی مهمان
    # --------------------------------------------------------

    def test_update_reservation_concurrently_with_public_guest_request(self):
        self.require_row_lock_support()

        active_reservation = self.create_reservation()

        pending_guest = Guest.objects.create(
            first_name="Pending",
            last_name="Guest",
            phone="09120000001",
        )

        pending_reservation = self.create_reservation(
            guest=pending_guest,
            check_in=self.today + timedelta(days=5),
            check_out=self.today + timedelta(days=7),
            status=Reservation.Status.PENDING,
        )

        update_url = reverse(
            "reservation-detail",
            args=[pending_reservation.pk],
        )

        update_request = {
            "url": update_url,
            "method": "patch",
            "user_id": self.manager.pk,
            "data": {
                "notes": "Updated concurrently.",
            },
        }

        public_request = {
            "url": self.public_url,
            "method": "post",
            "data": self.public_request_payload(),
        }

        update_status, public_status = self.run_concurrent_requests(
            update_request,
            public_request,
        )

        self.assertEqual(
            update_status,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            public_status,
            status.HTTP_201_CREATED,
        )

        pending_reservation.refresh_from_db()

        self.assertEqual(
            pending_reservation.notes,
            "Updated concurrently.",
        )

        self.assertEqual(
            GuestRequest.objects.filter(
                reservation=active_reservation,
            ).count(),
            1,
        )

    # --------------------------------------------------------
    # تست هم‌زمانی Check-in با درخواست عمومی مهمان
    # --------------------------------------------------------

    def test_check_in_concurrently_with_public_guest_request(self):
        self.require_row_lock_support()

        reservation = self.create_reservation(
            check_in=self.today - timedelta(days=1),
            check_out=self.today + timedelta(days=2),
            status=Reservation.Status.CONFIRMED,
        )

        check_in_url = reverse(
            "reservation-check-in",
            args=[reservation.pk],
        )

        check_in_request = {
            "url": check_in_url,
            "method": "post",
            "user_id": self.manager.pk,
        }

        public_request = {
            "url": self.public_url,
            "method": "post",
            "data": self.public_request_payload(),
        }

        check_in_status, public_status = self.run_concurrent_requests(
            check_in_request,
            public_request,
        )

        self.assertEqual(
            check_in_status,
            status.HTTP_200_OK,
        )

        # درخواست عمومی ممکن است قبل از Check-in اجرا شود
        # و اقامت فعال پیدا نکند، یا بعد از Check-in اجرا شود
        # و با موفقیت ثبت شود.
        self.assertIn(
            public_status,
            [
                status.HTTP_400_BAD_REQUEST,
                status.HTTP_201_CREATED,
            ],
        )

        reservation.refresh_from_db()

        self.assertEqual(
            reservation.status,
            Reservation.Status.CHECKED_IN,
        )

        self.assertEqual(
            GuestRequest.objects.filter(
                reservation=reservation,
            ).count(),
            1 if public_status == status.HTTP_201_CREATED else 0,
        )

    # --------------------------------------------------------
    # تست هم‌زمانی Check-out با درخواست عمومی مهمان
    # --------------------------------------------------------

    def test_check_out_concurrently_with_public_guest_request(self):
        self.require_row_lock_support()

        reservation = self.create_reservation(
            check_in=self.today - timedelta(days=1),
            check_out=self.today + timedelta(days=2),
            status=Reservation.Status.CHECKED_IN,
        )

        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        check_out_url = reverse(
            "reservation-check-out",
            args=[reservation.pk],
        )

        check_out_request = {
            "url": check_out_url,
            "method": "post",
            "user_id": self.manager.pk,
        }

        public_request = {
            "url": self.public_url,
            "method": "post",
            "data": self.public_request_payload(),
        }

        check_out_status, public_status = self.run_concurrent_requests(
            check_out_request,
            public_request,
        )

        self.assertEqual(
            check_out_status,
            status.HTTP_200_OK,
        )

        # اگر درخواست عمومی زودتر قفل را گرفته باشد ثبت می‌شود.
        # اگر Check-out زودتر انجام شود، اقامت دیگر فعال نیست.
        self.assertIn(
            public_status,
            [
                status.HTTP_400_BAD_REQUEST,
                status.HTTP_201_CREATED,
            ],
        )

        reservation.refresh_from_db()

        self.assertEqual(
            reservation.status,
            Reservation.Status.CHECKED_OUT,
        )

        self.assertEqual(
            GuestRequest.objects.filter(
                reservation=reservation,
            ).count(),
            1 if public_status == status.HTTP_201_CREATED else 0,
        )

    # بررسی جلوگیری از ثبت دو رزرو هم‌پوشان از طریق درخواست‌های واقعی API
    def test_concurrent_api_requests_cannot_create_overlapping_reservations(self):
        self.require_row_lock_support()

        # آماده‌سازی اطلاعات دو درخواست با تاریخ‌های هم‌پوشان
        first_payload = {
            "guest": self.guest.pk,
            "room": self.room.pk,
            "check_in": (self.today + timedelta(days=5)).isoformat(),
            "check_out": (self.today + timedelta(days=8)).isoformat(),
            "number_of_guests": 1,
        }

        second_payload = {
            "guest": self.guest.pk,
            "room": self.room.pk,
            "check_in": (self.today + timedelta(days=6)).isoformat(),
            "check_out": (self.today + timedelta(days=9)).isoformat(),
            "number_of_guests": 1,
        }

        # ارسال هم‌زمان دو درخواست واقعی برای ایجاد رزرو
        first_request = {
            "url": reverse("reservation-list"),
            "method": "post",
            "user_id": self.manager.pk,
            "data": first_payload,
        }

        second_request = {
            "url": reverse("reservation-list"),
            "method": "post",
            "user_id": self.manager.pk,
            "data": second_payload,
        }

        first_status, second_status = self.run_concurrent_requests(
            first_request,
            second_request,
        )

        # فقط یکی از درخواست‌ها باید موفق به ایجاد رزرو شود
        self.assertCountEqual(
            [first_status, second_status],
            [
                status.HTTP_201_CREATED,
                status.HTTP_400_BAD_REQUEST,
            ],
        )

        # بررسی اینکه فقط یک رزرو فعال در بازه هم‌پوشان ثبت شده است
        overlapping_reservations = Reservation.objects.filter(
            room=self.room,
            check_in__lt=self.today + timedelta(days=9),
            check_out__gt=self.today + timedelta(days=5),
            status__in=[
                Reservation.Status.PENDING,
                Reservation.Status.CONFIRMED,
                Reservation.Status.CHECKED_IN,
            ],
        )

        self.assertEqual(overlapping_reservations.count(), 1)

class DashboardReservationCountTests(APITestCase):
    """بررسی صحت شمارش ورود و خروج مهمان‌ها در داشبورد."""

    def setUp(self):
        self.manager = User.objects.create_user(
            username="dashboard_test_manager",
            password="TestPass123!",
            role="MANAGER",
        )

        # ایجاد مهمان آزمایشی
        self.guest = Guest.objects.create(
            first_name="Dashboard",
            last_name="Test",
            phone="09111112222",
        )

        # دریافت تاریخ امروز بر اساس منطقه زمانی پروژه
        self.today = timezone.localdate()
        self.room_counter = 900

        # احراز هویت با حساب مدیر
        self.client.force_authenticate(user=self.manager)

    def create_dashboard_reservation(
        self,
        reservation_status,
        check_in,
        check_out,
    ):
        # ایجاد اتاق جداگانه برای جلوگیری از تداخل رزروهای آزمایشی
        self.room_counter += 1

        room = Room.objects.create(
            number=str(self.room_counter),
            floor=9,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
            status=Room.RoomStatus.AVAILABLE,
        )

        # ایجاد رزرو با وضعیت و تاریخ‌های موردنظر
        return Reservation.objects.create(
            guest=self.guest,
            room=room,
            check_in=check_in,
            check_out=check_out,
            number_of_guests=1,
            status=reservation_status,
        )

    def test_dashboard_counts_only_checked_in_reservations(self):
        """فقط رزروهای دارای وضعیت CHECKED_IN باید شمارش شوند."""

        # وضعیت‌های مختلف برای رزروهایی که تاریخ ورودشان امروز است
        arrival_statuses = [
            Reservation.Status.CHECKED_IN,
            Reservation.Status.PENDING,
            Reservation.Status.CONFIRMED,
            Reservation.Status.CANCELLED,
            Reservation.Status.CHECKED_OUT,
        ]

        # وضعیت‌های مختلف برای رزروهایی که تاریخ خروجشان امروز است
        departure_statuses = [
            Reservation.Status.CHECKED_IN,
            Reservation.Status.PENDING,
            Reservation.Status.CONFIRMED,
            Reservation.Status.CANCELLED,
            Reservation.Status.CHECKED_OUT,
        ]

        # ایجاد رزروهای آزمایشی ورود امروز
        for reservation_status in arrival_statuses:
            self.create_dashboard_reservation(
                reservation_status=reservation_status,
                check_in=self.today,
                check_out=self.today + timedelta(days=1),
            )

        # ایجاد رزروهای آزمایشی خروج امروز
        for reservation_status in departure_statuses:
            self.create_dashboard_reservation(
                reservation_status=reservation_status,
                check_in=self.today - timedelta(days=1),
                check_out=self.today,
            )

        # ارسال درخواست به API داشبورد
        response = self.client.get("/api/dashboard/")

        # بررسی موفقیت پاسخ API
        self.assertEqual(response.status_code, 200)

        today_data = response.data["hotel_status"]["today"]

        # بررسی شمارش صحیح ورود و خروج مهمان‌ها
        self.assertEqual(today_data["check_ins"], 1)
        self.assertEqual(today_data["check_outs"], 1)

    def test_dashboard_counts_low_stock_from_both_inventories(self):
        # ایجاد کالای کم‌موجودی در انبار عمومی
        InventoryItem.objects.create(
            name="Dashboard Test General Item",
            category="Test",
            quantity="2.00",
            minimum_quantity="5.00",
        )

        # ایجاد ماده غذایی کم‌موجودی در انبار مواد غذایی
        food = Food.objects.create(
            name="Dashboard Test Food",
            category="Test",
        )

        food_item = FoodItem.objects.create(
            food=food,
            minimum_quantity="5.00",
        )

        FoodStock.objects.create(
            item=food_item,
            quantity="2.00",
            expiration_date=self.today + timedelta(days=30),
        )

        response = self.client.get("/api/dashboard/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["needs_attention"]["low_stock"],
            2,
        )

    def test_inventory_dashboard_counts_low_stock_from_both_inventories(self):
        # ایجاد کاربر با نقش انباردار
        inventory_user = User.objects.create_user(
            username="dashboard_test_inventory",
            password="TestPass123!",
            role="INVENTORY",
        )

        # ایجاد کالای کم‌موجودی در انبار عمومی
        InventoryItem.objects.create(
            name="Dashboard Test General Item",
            category="Test",
            quantity="2.00",
            minimum_quantity="5.00",
        )

        # ایجاد ماده غذایی کم‌موجودی در انبار مواد غذایی
        food = Food.objects.create(
            name="Dashboard Test Food",
            category="Test",
        )

        food_item = FoodItem.objects.create(
            food=food,
            minimum_quantity="5.00",
        )

        FoodStock.objects.create(
            item=food_item,
            quantity="2.00",
            expiration_date=self.today + timedelta(days=30),
        )

        # ارسال درخواست با حساب انباردار
        self.client.force_authenticate(user=inventory_user)
        response = self.client.get("/api/dashboard/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["inventory"]["low_stock"], 2)
        self.assertEqual(response.data["needs_attention"]["low_stock"], 2)