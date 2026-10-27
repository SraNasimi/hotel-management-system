
from datetime import date, timedelta

from django.core.exceptions import ValidationError as DjangoValidationError
from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User
from guests.models import Guest
from rooms.models import Room
from reservations.models import Reservation
from housekeeping.models import HousekeepingTask
from notifications.models import Notification
from hotel_timeline.models import TimelineEvent


class ReservationModelTests(TestCase):

    def setUp(self):
        # ساخت مهمان و اتاق نمونه برای آزمون قوانین مدل رزرو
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
            status="AVAILABLE",
        )
        self.today = date.today()

    # بررسی محاسبه مبلغ رزرو بر اساس تعداد شب‌ها و قیمت هر شب
    def test_total_amount_is_calculated_from_nights(self):
        reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
            number_of_guests=2,
        )
        self.assertEqual(reservation.total_amount, 3000000)

    # بررسی رد رزرو در صورتی که تاریخ خروج قبل از ورود باشد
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

    # بررسی رد رزرو در صورتی که تاریخ ورود و خروج یکسان باشند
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

    # بررسی اینکه تعداد مهمان‌ها از ظرفیت اتاق بیشتر نباشد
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

    # بررسی اینکه اتاق در حال نظافت برای رزرو قابل استفاده نباشد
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

    # بررسی اینکه اتاق در حال تعمیر برای رزرو قابل استفاده نباشد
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

    # بررسی جلوگیری از رزرو هم‌زمان یک اتاق در تاریخ‌های هم‌پوشان
    def test_overlapping_active_reservation_is_rejected(self):
        Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
            number_of_guests=1,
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

    # بررسی امکان رزرو همان اتاق در بازه‌ای که رزرو قبلی تمام شده است
    def test_non_overlapping_reservation_is_allowed(self):
        Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=2),
            number_of_guests=1,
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


class ReservationAPITests(APITestCase):

    def setUp(self):
        # ساخت مدیر، پذیرش و خانه‌دار برای بررسی دسترسی به API رزرو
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

        # ساخت مهمان، اتاق و رزرو نمونه برای آزمون عملیات API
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
            status="AVAILABLE",
        )
        self.today = date.today()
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

    # بررسی اینکه کاربر ناشناس نمی‌تواند فهرست رزروها را مشاهده کند
    def test_unauthenticated_user_cannot_list_reservations(self):
        response = self.client.get(self.list_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی دسترسی مدیر به فهرست رزروها
    def test_manager_can_list_reservations(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی دسترسی پذیرش به فهرست رزروها
    def test_reception_can_list_reservations(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی اینکه خانه‌دار اجازه مشاهده فهرست رزروها را ندارد
    def test_housekeeping_cannot_list_reservations(self):
        self.client.force_authenticate(user=self.housekeeping)
        response = self.client.get(self.list_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ایجاد رزرو معتبر توسط پذیرش
    def test_reception_can_create_reservation(self):
        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            self.list_url,
            {
                "guest": another_guest.id,
                "room": self.room.id,
                "check_in": str(self.today + timedelta(days=5)),
                "check_out": str(self.today + timedelta(days=7)),
                "number_of_guests": 2,
                "notes": "Test reservation",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Reservation.objects.count(), 2)

    # بررسی اینکه وضعیت و مبلغ رزرو از طریق Serializer قابل تغییر مستقیم نیستند
    def test_status_and_total_amount_are_read_only(self):
        self.client.force_authenticate(user=self.reception)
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

    # بررسی اینکه رزروها حذف نمی‌شوند و باید لغو شوند
    def test_reservation_cannot_be_deleted(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.delete(self.detail_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertTrue(
            Reservation.objects.filter(pk=self.reservation.pk).exists()
        )

    # بررسی اینکه رزرو در وضعیت Pending توسط مدیر قابل تأیید است
    def test_manager_can_confirm_pending_reservation(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "reservation-confirm",
                args=[self.reservation.id],
            )
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.reservation.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

    # بررسی اینکه رزرو تأییدشده را نمی‌توان دوباره تأیید کرد
    def test_confirming_non_pending_reservation_is_rejected(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "reservation-confirm",
                args=[self.reservation.id],
            )
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی لغو رزرو Pending و باقی ماندن رکورد آن در پایگاه داده
    def test_manager_can_cancel_pending_reservation(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "reservation-cancel",
                args=[self.reservation.id],
            )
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

    # بررسی رد لغو رزروی که قبلاً وارد مرحله Check-in شده است
    def test_checked_in_reservation_cannot_be_cancelled(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "reservation-cancel",
                args=[self.reservation.id],
            )
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ورود مهمان از طریق رزرو تأییدشده و اشغال شدن اتاق
    def test_manager_can_check_in_confirmed_reservation(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "reservation-check-in",
                args=[self.reservation.id],
            )
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_IN,
        )
        self.assertEqual(self.room.status, Room.RoomStatus.OCCUPIED)
        self.assertTrue(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.CHECK_IN,
                room_number=self.room.number,
            ).exists()
        )

    # بررسی جلوگیری از ورود مهمان در صورتی که رزرو تأیید نشده باشد
    def test_pending_reservation_cannot_check_in(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "reservation-check-in",
                args=[self.reservation.id],
            )
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی خروج مهمان، تغییر وضعیت اتاق به Cleaning و ایجاد وظیفه نظافت
    def test_manager_can_check_out_guest(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])
        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "reservation-check-out",
                args=[self.reservation.id],
            )
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_OUT,
        )
        self.assertEqual(self.room.status, Room.RoomStatus.CLEANING)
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

    # بررسی جلوگیری از خروج مهمانی که هنوز Check-in نشده است
    def test_pending_reservation_cannot_check_out(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "reservation-check-out",
                args=[self.reservation.id],
            )
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
