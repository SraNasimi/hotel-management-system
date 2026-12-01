from django.test import TestCase
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APITestCase

from guest_requests.models import GuestRequest
from guests.models import Guest
from rooms.models import Room
from users.models import User
from datetime import date, timedelta

from reservations.models import Reservation
from reviews.models import Review

class GuestAPITests(APITestCase):

    def setUp(self):
        # ساخت کاربران با نقش‌های مختلف برای بررسی سطح دسترسی API
        self.manager = User.objects.create_user(
            username="guest_manager",
            password="TestPass123!",
            role="MANAGER",
        )
        self.reception = User.objects.create_user(
            username="guest_reception",
            password="TestPass123!",
            role="RECEPTION",
        )
        self.housekeeping = User.objects.create_user(
            username="guest_housekeeping",
            password="TestPass123!",
            role="HOUSEKEEPING",
        )

        # ساخت یک مهمان نمونه برای تست دریافت، ویرایش و حذف
        self.guest = Guest.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09123456789",
            email="ali@example.com",
            national_id="1234567890",
            nationality="Iranian",
            notes="Test guest",
        )

        self.list_url = reverse("guest-list")
        self.detail_url = reverse("guest-detail", args=[self.guest.id])

    # بررسی اینکه کاربر احراز هویت‌نشده اجازه مشاهده مهمان‌ها را ندارد
    def test_unauthenticated_user_cannot_list_guests(self):
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    # بررسی اینکه مدیر اجازه مشاهده فهرست مهمان‌ها را دارد
    def test_manager_can_list_guests(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی اینکه پذیرش اجازه مشاهده فهرست مهمان‌ها را دارد
    def test_reception_can_list_guests(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی اینکه نقش خانه‌داری اجازه مشاهده فهرست مهمان‌ها را ندارد
    def test_housekeeping_cannot_list_guests(self):
        self.client.force_authenticate(user=self.housekeeping)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی ایجاد مهمان جدید توسط مدیر
    def test_manager_can_create_guest(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(self.list_url, {
            "first_name": "Sara",
            "last_name": "Karimi",
            "phone": "09111111111",
            "email": "sara@example.com",
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Guest.objects.count(), 2)

    # بررسی ایجاد مهمان جدید توسط کارمند پذیرش
    def test_reception_can_create_guest(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(self.list_url, {
            "first_name": "Reza",
            "last_name": "Moradi",
            "phone": "09222222222",
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    # بررسی اینکه شماره تلفن برای ایجاد مهمان الزامی است
    def test_guest_phone_is_required(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(self.list_url, {
            "first_name": "Nima",
            "last_name": "Rostami",
        }, format="json")
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی رد کردن شماره تلفن نامعتبر هنگام ایجاد مهمان
    def test_guest_invalid_phone_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        invalid_phones = [
            "0912000000",       # 10 رقم
            "091200000000",    # 12 رقم
            "09120abc000",     # حروف
            "09120 00000",    # فاصله
            "+989120000000",  # علامت و فرمت نامعتبر
            " 09120000000 ",  # فاصله در ابتدا و انتهای شماره
            "09120000000 ",   # فاصله در انتهای شماره
        ]

        for index, phone in enumerate(invalid_phones):
            with self.subTest(phone=phone):
                response = self.client.post(
                    self.list_url,
                    {
                        "first_name": "Test",
                        "last_name": "Guest",
                        "phone": phone,
                        "email": f"invalid_phone_{index}@example.com",
                    },
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        # بررسی اینکه هیچ مهمانی با شماره تلفن نامعتبر ایجاد نشده است
        self.assertEqual(Guest.objects.count(), 1)

    # بررسی رد کردن کد ملی نامعتبر هنگام ایجاد مهمان
    def test_guest_invalid_national_id_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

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
                response = self.client.post(
                    self.list_url,
                    {
                        "first_name": "Test",
                        "last_name": "Guest",
                        "phone": f"0913000000{index}",
                        "national_id": national_id,
                    },
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        # بررسی اینکه هیچ مهمانی با کد ملی نامعتبر ایجاد نشده است
        self.assertEqual(Guest.objects.count(), 1)

    # بررسی پذیرش کد ملی معتبر و کد ملی خالی
    def test_guest_valid_or_empty_national_id_is_accepted(self):
        self.client.force_authenticate(user=self.manager)

        # ایجاد مهمان با کد ملی معتبر
        valid_response = self.client.post(
            self.list_url,
            {
                "first_name": "Valid",
                "last_name": "NationalID",
                "phone": "09130000001",
                "national_id": "0987654321",
            },
            format="json",
        )

        self.assertEqual(
            valid_response.status_code,
            status.HTTP_201_CREATED,
        )

        valid_guest = Guest.objects.get(phone="09130000001")
        self.assertEqual(valid_guest.national_id, "0987654321")

        # ایجاد مهمان بدون کد ملی، چون کد ملی اختیاری است
        empty_response = self.client.post(
            self.list_url,
            {
                "first_name": "Empty",
                "last_name": "NationalID",
                "phone": "09130000002",
                "national_id": "",
            },
            format="json",
        )

        self.assertEqual(
            empty_response.status_code,
            status.HTTP_201_CREATED,
        )

        empty_guest = Guest.objects.get(phone="09130000002")
        self.assertEqual(empty_guest.national_id, "")

    # بررسی دریافت جزئیات یک مهمان توسط مدیر
    def test_manager_can_retrieve_guest(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["first_name"], "Ali")

    # بررسی ویرایش اطلاعات مهمان توسط پذیرش
    def test_reception_can_update_guest(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.patch(
            self.detail_url,
            {"phone": "09333333333"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.guest.refresh_from_db()
        self.assertEqual(self.guest.phone, "09333333333")

    # بررسی ممنوعیت حذف مهمان بدون سابقه توسط مدیر
    def test_manager_cannot_delete_guest_without_history(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.assertTrue(
            Guest.objects.filter(pk=self.guest.pk).exists()
        )

    # بررسی ممنوعیت حذف مهمان بدون سابقه توسط پذیرش
    def test_reception_cannot_delete_guest_without_history(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.assertTrue(
            Guest.objects.filter(pk=self.guest.pk).exists()
        )

    # بررسی مرتب‌سازی مهمان‌ها بر اساس زمان ایجاد و شناسه
    def test_guests_are_ordered_by_newest_first(self):
        from django.utils import timezone
        from datetime import timedelta

        older_guest = Guest.objects.create(
            first_name="Older",
            last_name="Guest",
            phone="09000000000",
        )

        # تعیین زمان‌های متفاوت و قطعی برای جلوگیری از ابهام در مرتب‌سازی
        Guest.objects.filter(pk=older_guest.pk).update(
            created_at=timezone.now() - timedelta(days=2)
        )
        Guest.objects.filter(pk=self.guest.pk).update(
            created_at=timezone.now() - timedelta(days=1)
        )

        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data[0]["id"], self.guest.id)
        self.assertEqual(response.data[1]["id"], older_guest.id)

        # بررسی اینکه نقش تعمیرات اجازه مشاهده فهرست مهمان‌ها را ندارد
    def test_maintenance_cannot_list_guests(self):
        maintenance = User.objects.create_user(
            username="guest_maintenance",
            password="TestPass123!",
            role="MAINTENANCE",
        )

        self.client.force_authenticate(user=maintenance)
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی اینکه نقش انبارداری اجازه مشاهده فهرست مهمان‌ها را ندارد
    def test_inventory_cannot_list_guests(self):
        inventory = User.objects.create_user(
            username="guest_inventory",
            password="TestPass123!",
            role="INVENTORY",
        )

        self.client.force_authenticate(user=inventory)
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        # بررسی رد کردن ایمیل نامعتبر هنگام ایجاد مهمان
    def test_guest_invalid_email_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "first_name": "Sara",
                "last_name": "Karimi",
                "phone": "09111111111",
                "email": "invalid-email",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی الزامی بودن نام و نام خانوادگی مهمان
    def test_guest_name_fields_are_required(self):
        self.client.force_authenticate(user=self.manager)

        payloads = [
            {
                "last_name": "Karimi",
                "phone": "09111111111",
            },
            {
                "first_name": "Sara",
                "phone": "09111111112",
            },
        ]

        for payload in payloads:
            with self.subTest(payload=payload):
                response = self.client.post(
                    self.list_url,
                    payload,
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        # بررسی امکان ایجاد مهمان بدون فیلدهای اختیاری
    def test_guest_can_be_created_without_optional_fields(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "first_name": "Nima",
                "last_name": "Rostami",
                "phone": "09123456780",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        guest = Guest.objects.get(phone="09123456780")
        self.assertEqual(guest.email, "")
        self.assertEqual(guest.national_id, "")
        self.assertEqual(guest.nationality, "")
        self.assertEqual(guest.notes, "")

        # بررسی اینکه نقش‌های غیرمجاز نمی‌توانند مهمان ایجاد کنند
    def test_unauthorized_roles_cannot_create_guest(self):
        unauthorized_roles = [
            "HOUSEKEEPING",
            "MAINTENANCE",
            "INVENTORY",
        ]

        for role in unauthorized_roles:
            with self.subTest(role=role):
                user = User.objects.create_user(
                    username=f"guest_{role.lower()}_create",
                    password="TestPass123!",
                    role=role,
                )

                self.client.force_authenticate(user=user)

                response = self.client.post(
                    self.list_url,
                    {
                        "first_name": "Test",
                        "last_name": "Guest",
                        "phone": "09123456780",
                    },
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

        # بررسی اینکه نقش‌های غیرمجاز نمی‌توانند مهمان را ویرایش یا حذف کنند
    def test_unauthorized_roles_cannot_update_or_delete_guest(self):
        unauthorized_roles = [
            "HOUSEKEEPING",
            "MAINTENANCE",
            "INVENTORY",
        ]

        for role in unauthorized_roles:
            with self.subTest(role=role):
                user = User.objects.create_user(
                    username=f"guest_{role.lower()}_modify",
                    password="TestPass123!",
                    role=role,
                )

                self.client.force_authenticate(user=user)

                update_response = self.client.patch(
                    self.detail_url,
                    {"phone": "09999999999"},
                    format="json",
                )

                self.assertEqual(
                    update_response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

                delete_response = self.client.delete(self.detail_url)

                self.assertEqual(
                    delete_response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

                self.guest.refresh_from_db()
                self.assertEqual(self.guest.phone, "09123456789")
                self.assertTrue(
                    Guest.objects.filter(pk=self.guest.pk).exists()
                )

        # بررسی غیرقابل‌ویرایش بودن created_at از طریق API
    def test_guest_created_at_is_read_only(self):
        from django.utils import timezone
        from datetime import timedelta

        self.client.force_authenticate(user=self.manager)

        fake_created_at = (
            timezone.now() - timedelta(days=100)
        ).isoformat()

        create_response = self.client.post(
            self.list_url,
            {
                "first_name": "Test",
                "last_name": "Guest",
                "phone": "09123456780",
                "created_at": fake_created_at,
            },
            format="json",
        )

        self.assertEqual(
            create_response.status_code,
            status.HTTP_201_CREATED,
        )

        guest = Guest.objects.get(phone="09123456780")

        self.assertNotEqual(
            guest.created_at.isoformat(),
            fake_created_at,
        )

        original_created_at = guest.created_at

        update_response = self.client.patch(
            reverse("guest-detail", args=[guest.id]),
            {"created_at": fake_created_at},
            format="json",
        )

        self.assertEqual(
            update_response.status_code,
            status.HTTP_200_OK,
        )

        guest.refresh_from_db()

        self.assertEqual(guest.created_at, original_created_at)

    # بررسی جلوگیری از حذف مهمان دارای درخواست ثبت‌شده از طریق API
    def test_manager_cannot_delete_guest_with_history(self):
        room = Room.objects.create(
            number="801",
            floor=8,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
        )

        GuestRequest.objects.create(
            guest=self.guest,
            room=room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean room",
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.assertTrue(
            Guest.objects.filter(pk=self.guest.pk).exists()
        )

    # بررسی جلوگیری از حذف مهمان دارای رزرو از طریق API
    def test_manager_cannot_delete_guest_with_reservation(self):
        room = Room.objects.create(
            number="803",
            floor=8,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
        )

        today = date.today()

        Reservation.objects.create(
            guest=self.guest,
            room=room,
            check_in=today + timedelta(days=1),
            check_out=today + timedelta(days=3),
            number_of_guests=1,
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.assertTrue(
            Guest.objects.filter(pk=self.guest.pk).exists()
        )

    # بررسی جلوگیری از حذف مهمان دارای نظر ثبت‌شده از طریق API
    def test_manager_cannot_delete_guest_with_review(self):
        room = Room.objects.create(
            number="804",
            floor=8,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
        )

        Review.objects.create(
            guest=self.guest,
            room=room,
            rating=5,
            comment="Great stay",
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.assertTrue(
            Guest.objects.filter(pk=self.guest.pk).exists()
        )

    # بررسی ممنوعیت مشاهده جزئیات مهمان توسط کاربر احراز هویت‌نشده
    def test_unauthenticated_user_cannot_retrieve_guest(self):
        response = self.client.get(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی ممنوعیت مشاهده جزئیات مهمان توسط نقش‌های غیرمجاز
    def test_unauthorized_roles_cannot_retrieve_guest(self):
        unauthorized_roles = [
            "HOUSEKEEPING",
            "MAINTENANCE",
            "INVENTORY",
        ]

        for role in unauthorized_roles:
            with self.subTest(role=role):
                user = User.objects.create_user(
                    username=f"guest_{role.lower()}_retrieve",
                    password="TestPass123!",
                    role=role,
                )

                self.client.force_authenticate(user=user)

                response = self.client.get(self.detail_url)

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

    # بررسی جلوگیری از حذف مهمان دارای سابقه توسط کارمند پذیرش
    def test_reception_cannot_delete_guest_with_history(self):
        room = Room.objects.create(
            number="802",
            floor=8,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
        )

        GuestRequest.objects.create(
            guest=self.guest,
            room=room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean room",
        )

        self.client.force_authenticate(user=self.reception)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.assertTrue(
            Guest.objects.filter(pk=self.guest.pk).exists()
        )
