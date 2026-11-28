
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier
from unittest.mock import patch
from uuid import uuid4

from django.core.exceptions import ValidationError
from django.db import close_old_connections, connections
from django.db.models.deletion import ProtectedError
from django.test import (
    TestCase,
    TransactionTestCase,
    override_settings,
)
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APIClient, APITestCase
from rest_framework.throttling import AnonRateThrottle

from guests.models import Guest
from hotel_timeline.models import TimelineEvent
from notifications.models import Notification
from reservations.models import Reservation
from rooms.models import Room
from rooms.qr import create_room_qr_token
from users.models import User

from .models import GuestRequest

class GuestRequestModelTests(TestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="gr_model_manager",
            password="TestPass123!",
            role="MANAGER",
        )
        self.guest = Guest.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09123456789",
        )
        self.room = Room.objects.create(
            number="701",
            floor=7,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
        )

    # تست ایجاد درخواست با مقادیر پیش‌فرض
    def test_create_request_with_defaults(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.SUPPLIES,
            description="Extra towels",
        )

        self.assertEqual(request.status, GuestRequest.Status.PENDING)
        self.assertEqual(request.priority, GuestRequest.Priority.MEDIUM)
        self.assertIsNone(request.assigned_to)
        self.assertIsNone(request.completed_at)
        self.assertTrue(request.tracking_code)
        self.assertEqual(len(request.tracking_code), 24)

    # تست یکتا بودن کد پیگیری درخواست‌ها
    def test_tracking_codes_are_unique(self):
        first = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.SUPPLIES,
            description="Towels",
        )
        second = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean room",
        )

        self.assertNotEqual(first.tracking_code, second.tracking_code)

    # تست نمایش متنی درخواست
    def test_string_representation(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean room",
        )

        self.assertEqual(str(request), "Ali Ahmadi - CLEANING")

    # بررسی جلوگیری از حذف مهمان و حفظ درخواست ثبت‌شده مرتبط با او
    def test_guest_with_request_cannot_be_deleted(self):
        guest_request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean room",
        )

        guest_id = self.guest.id
        request_id = guest_request.id

        with self.assertRaises(ProtectedError):
            self.guest.delete()

        self.assertTrue(
            Guest.objects.filter(id=guest_id).exists()
        )
        self.assertTrue(
            GuestRequest.objects.filter(id=request_id).exists()
        )

    # تست اعلان برای درخواست با اولویت بالا
    @patch("guest_requests.models.notify_managers_and_reception")
    def test_high_priority_request_sends_notification(self, notify):
        GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.MAINTENANCE,
            description="Broken air conditioner",
            priority=GuestRequest.Priority.HIGH,
        )

        notify.assert_called_once()

    # بررسی بازگشت ایجاد درخواست در صورت شکست ارسال اعلان
    @patch(
        "guest_requests.models.notify_managers_and_reception",
        side_effect=RuntimeError("Notification failed."),
    )
    def test_high_priority_request_rolls_back_if_notification_fails(self, notify):
        with self.assertRaises(RuntimeError):
            GuestRequest.objects.create(
                guest=self.guest,
                room=self.room,
                request_type=GuestRequest.RequestType.MAINTENANCE,
                description="Broken air conditioner",
                priority=GuestRequest.Priority.HIGH,
            )

        self.assertEqual(GuestRequest.objects.count(), 0)
        notify.assert_called_once()

    # تست اعلان برای درخواست فوری
    @patch("guest_requests.models.notify_managers_and_reception")
    def test_urgent_request_sends_notification(self, notify):
        GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.MAINTENANCE,
            description="Urgent repair",
            priority=GuestRequest.Priority.URGENT,
        )

        notify.assert_called_once()

    # تست عدم ارسال اعلان برای درخواست با اولویت متوسط
    @patch("guest_requests.models.notify_managers_and_reception")
    def test_medium_priority_request_does_not_send_alert(self, notify):
        GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.SUPPLIES,
            description="Extra towels",
            priority=GuestRequest.Priority.MEDIUM,
        )

        notify.assert_not_called()

    # تست جلوگیری از تکمیل درخواست قبل از شروع آن
    def test_pending_request_cannot_be_completed(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean room",
        )

        with self.assertRaises(ValidationError):
            request.complete_request(actor=self.manager)

    # تست تکمیل درخواست در حال انجام و ثبت زمان تکمیل
    def test_in_progress_request_can_be_completed(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean room",
            status=GuestRequest.Status.IN_PROGRESS,
        )

        request.complete_request(actor=self.manager)
        request.refresh_from_db()

        self.assertEqual(request.status, GuestRequest.Status.COMPLETED)
        self.assertIsNotNone(request.completed_at)

    # تست ثبت رویداد تایم‌لاین پس از تکمیل درخواست
    def test_completion_creates_timeline_event(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean room",
            status=GuestRequest.Status.IN_PROGRESS,
        )

        request.complete_request(actor=self.manager)

        event = TimelineEvent.objects.get(
            title="Guest Request Completed",
            room_number=self.room.number,
        )
        self.assertEqual(event.actor, self.manager)
        self.assertEqual(
            event.event_type,
            TimelineEvent.EventType.GUEST_REQUEST,
        )

    # تست حذف کد پیگیری در صورت ذخیره نشدن آن به شکل دستی
    def test_tracking_code_is_generated_when_missing(self):
        request = GuestRequest(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.OTHER,
            description="Other request",
            tracking_code="",
        )
        request.save()

        self.assertTrue(request.tracking_code)

        # بررسی ذخیره شدن Tracking Code هنگام استفاده از update_fields
    def test_tracking_code_is_saved_with_update_fields(self):
        guest_request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Test tracking code update",
        )

        guest_request.tracking_code = None
        guest_request.save(update_fields=["description"])

        guest_request.refresh_from_db()

        self.assertIsNotNone(guest_request.tracking_code)
        self.assertTrue(guest_request.tracking_code)

        # در صورت شکست ثبت رویداد تایم‌لاین، تکمیل درخواست باید لغو شود.
    @patch("guest_requests.models.create_timeline_event")
    def test_complete_request_rolls_back_if_timeline_creation_fails(
        self, mock_create_timeline
    ):
        mock_create_timeline.side_effect = Exception(
            "Timeline creation failed"
        )

        guest_request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Test request",
            status=GuestRequest.Status.IN_PROGRESS,
        )

        with self.assertRaises(Exception):
            guest_request.complete_request(actor=self.manager)

        guest_request.refresh_from_db()

        self.assertEqual(
            guest_request.status,
            GuestRequest.Status.IN_PROGRESS,
        )
        self.assertIsNone(guest_request.completed_at)

class GuestRequestAPITests(APITestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="gr_api_manager",
            password="TestPass123!",
            role="MANAGER",
        )
        self.reception = User.objects.create_user(
            username="gr_api_reception",
            password="TestPass123!",
            role="RECEPTION",
        )
        self.housekeeping = User.objects.create_user(
            username="gr_api_housekeeping",
            password="TestPass123!",
            role="HOUSEKEEPING",
        )
        self.maintenance = User.objects.create_user(
            username="gr_api_maintenance",
            password="TestPass123!",
            role="MAINTENANCE",
        )
        self.inventory = User.objects.create_user(
            username="gr_api_inventory",
            password="TestPass123!",
            role="INVENTORY",
        )

        self.guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )
        self.room = Room.objects.create(
            number="702",
            floor=7,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
        )
        self.other_room = Room.objects.create(
            number="703",
            floor=7,
            room_type="SINGLE",
            capacity=1,
            price_per_night=300000,
        )

        self.request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Clean the room",
        )

        self.list_url = reverse("guest-request-list")
        self.detail_url = reverse(
            "guest-request-detail",
            args=[self.request.pk],
        )

    # تست جلوگیری از دسترسی مهمان ناشناس به API داخلی
    def test_unauthenticated_user_cannot_list_requests(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # تست دسترسی مدیر به فهرست درخواست‌ها
    def test_manager_can_list_requests(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست دسترسی پذیرش به فهرست درخواست‌ها
    def test_reception_can_list_requests(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست جلوگیری از دسترسی انباردار به درخواست‌ها
    def test_inventory_cannot_list_requests(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست محدود بودن درخواست‌های خانه‌داری به نظافت و ملزومات
    def test_housekeeping_sees_only_cleaning_and_supplies(self):
        GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.MAINTENANCE,
            description="Repair AC",
        )
        GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.SUPPLIES,
            description="More towels",
        )

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        types = {item["request_type"] for item in response.data}
        self.assertEqual(
            types,
            {
                GuestRequest.RequestType.CLEANING,
                GuestRequest.RequestType.SUPPLIES,
            },
        )

    # تست محدود بودن درخواست‌های تعمیرات به درخواست‌های نگهداری
    def test_maintenance_sees_only_maintenance_requests(self):
        GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.MAINTENANCE,
            description="Repair AC",
        )

        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(
            all(
                item["request_type"] == GuestRequest.RequestType.MAINTENANCE
                for item in response.data
            )
        )

    # تست جلوگیری از مشاهده درخواست نظافت توسط کارکنان تعمیرات
    def test_maintenance_cannot_retrieve_cleaning_request(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی اینکه خانه‌داری نمی‌تواند درخواست تعمیرات را مشاهده کند
    def test_housekeeping_cannot_retrieve_maintenance_request(self):
        maintenance_request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.MAINTENANCE,
            description="Repair air conditioner",
        )

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(
            reverse(
                "guest-request-detail",
                args=[maintenance_request.pk],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی اینکه تعمیرات نمی‌تواند درخواست نظافت را شروع کند
    def test_maintenance_cannot_start_cleaning_request(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.post(
            f"{self.detail_url}start/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.PENDING,
        )

    # بررسی اینکه تعمیرات نمی‌تواند درخواست تخصیص‌یافته به خانه‌داری را تکمیل کند
    def test_maintenance_cannot_complete_housekeeping_request(self):
        self.request.status = GuestRequest.Status.IN_PROGRESS
        self.request.assigned_to = self.housekeeping
        self.request.save(update_fields=["status", "assigned_to"])

        self.client.force_authenticate(user=self.maintenance)

        response = self.client.post(
            f"{self.detail_url}complete/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.IN_PROGRESS,
        )

    # بررسی اینکه کارمند نتواند درخواست واگذارشده به کارمند دیگر را شروع کند
    def test_employee_cannot_start_another_employees_request(self):
        other_housekeeping = User.objects.create_user(
            username="other_housekeeping_start",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )

        self.request.assigned_to = other_housekeeping
        self.request.save(update_fields=["assigned_to"])

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}start/",
        )

        # درخواست کارمند دیگر در فهرست دسترسی این کارمند نیست
        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # اطمینان از اینکه مسئول درخواست و وضعیت آن تغییر نکرده‌اند
        self.request.refresh_from_db()
        self.assertEqual(
            self.request.assigned_to,
            other_housekeeping,
        )
        self.assertEqual(
            self.request.status,
            "PENDING",
        )

    # تست شروع درخواست توسط خانه‌داری و تخصیص خودکار درخواست آزاد
    def test_housekeeping_can_start_unassigned_request(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}start/",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.IN_PROGRESS,
        )
        self.assertEqual(self.request.assigned_to, self.housekeeping)

    # تست شروع درخواست توسط تعمیرکار
    def test_maintenance_can_start_maintenance_request(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.MAINTENANCE,
            description="Repair AC",
        )
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.post(
            f"{reverse('guest-request-detail', args=[request.pk])}start/",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        request.refresh_from_db()
        self.assertEqual(request.assigned_to, self.maintenance)

    # تست جلوگیری از شروع دوباره درخواست در حال انجام
    def test_request_cannot_be_started_twice(self):
        self.request.status = GuestRequest.Status.IN_PROGRESS
        self.request.assigned_to = self.housekeeping
        self.request.save()

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}start/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست تکمیل درخواست تخصیص‌یافته به خود کارمند
    def test_assigned_housekeeping_can_complete_request(self):
        self.request.status = GuestRequest.Status.IN_PROGRESS
        self.request.assigned_to = self.housekeeping
        self.request.save()

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}complete/",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.COMPLETED,
        )
        self.assertIsNotNone(self.request.completed_at)

    def test_employee_cannot_complete_another_employees_request(self):
        other_housekeeping = User.objects.create_user(
            username="other_housekeeping",
            password="testpass123",
            role=User.Role.HOUSEKEEPING,
        )

        self.request.status = GuestRequest.Status.IN_PROGRESS
        self.request.assigned_to = other_housekeeping
        self.request.save()

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}complete/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )
    
    # تست لغو درخواست توسط مدیر
    def test_manager_can_cancel_request(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            f"{self.detail_url}cancel/",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNotNone(response.data["cancelled_at"])
        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.CANCELLED,
        )

        self.assertIsNotNone(self.request.cancelled_at)
        self.assertIsNone(self.request.completed_at)

    # تست جلوگیری از لغو درخواست توسط خانه‌داری
    def test_housekeeping_cannot_cancel_request(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}cancel/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست جلوگیری از لغو درخواست تکمیل‌شده
    def test_completed_request_cannot_be_cancelled(self):
        self.request.status = GuestRequest.Status.COMPLETED
        self.request.save()

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            f"{self.detail_url}cancel/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی امکان لغو درخواست توسط کاربر پذیرش
    def test_reception_can_cancel_request(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            f"{self.detail_url}cancel/",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.CANCELLED,
        )

        self.assertIsNotNone(self.request.cancelled_at)
        self.assertIsNone(self.request.completed_at)

    # بررسی جلوگیری از شروع مجدد درخواست لغوشده توسط کارمند
    def test_employee_cannot_start_cancelled_request(self):
        self.request.status = GuestRequest.Status.CANCELLED
        self.request.save(update_fields=["status"])

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}start/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.CANCELLED,
        )

    # بررسی امکان لغو درخواست در حال انجام توسط مدیر
    def test_manager_can_cancel_in_progress_request(self):
        self.request.status = GuestRequest.Status.IN_PROGRESS
        self.request.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            f"{self.detail_url}cancel/",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.CANCELLED,
        )

    # بررسی جلوگیری از لغو درخواست تکمیل‌شده توسط کاربر پذیرش
    def test_reception_cannot_cancel_completed_request(self):
        self.request.status = GuestRequest.Status.COMPLETED
        self.request.save(update_fields=["status"])

        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            f"{self.detail_url}cancel/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.COMPLETED,
        )

    # تست جلوگیری از حذف درخواست توسط کارکنان
    def test_housekeeping_cannot_delete_request(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست جلوگیری از ویرایش مستقیم درخواست از API
    def test_request_does_not_allow_direct_update(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"description": "Changed"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی اینکه مدیر نمی‌تواند درخواست مهمان را به‌صورت مستقیم حذف کند
    def test_manager_cannot_delete_guest_request(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertTrue(
            GuestRequest.objects.filter(
                pk=self.detail_url.split("/")[-2]
            ).exists()
        )

    # بررسی اینکه پذیرش نمی‌تواند درخواست مهمان را به‌صورت مستقیم حذف کند
    def test_reception_cannot_delete_guest_request(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertTrue(
            GuestRequest.objects.filter(
                pk=self.detail_url.split("/")[-2]
            ).exists()
        )

        # تست تکمیل درخواست در حال انجام توسط مدیر
    def test_manager_can_complete_in_progress_request(self):
        self.request.status = GuestRequest.Status.IN_PROGRESS
        self.request.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            f"{self.detail_url}complete/",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.COMPLETED,
        )
        self.assertIsNotNone(self.request.completed_at)

    # تست تکمیل درخواست در حال انجام توسط پذیرش
    def test_reception_can_complete_in_progress_request(self):
        self.request.status = GuestRequest.Status.IN_PROGRESS
        self.request.save(update_fields=["status"])

        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            f"{self.detail_url}complete/",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.COMPLETED,
        )

    # تست جلوگیری از تکمیل درخواست توسط کارمند فاقد تخصیص
    def test_employee_cannot_complete_unassigned_request(self):
        self.request.status = GuestRequest.Status.IN_PROGRESS
        self.request.assigned_to = None
        self.request.save(update_fields=["status", "assigned_to"])

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}complete/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.request.refresh_from_db()
        self.assertEqual(
            self.request.status,
            GuestRequest.Status.IN_PROGRESS,
        )

    # تست جلوگیری از تکمیل دوباره درخواست تکمیل‌شده
    def test_completed_request_cannot_be_completed_again(self):
        self.request.status = GuestRequest.Status.COMPLETED
        self.request.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            f"{self.detail_url}complete/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست جلوگیری از تکمیل درخواست لغوشده
    def test_cancelled_request_cannot_be_completed(self):
        self.request.status = GuestRequest.Status.CANCELLED
        self.request.assigned_to = self.housekeeping
        self.request.save(update_fields=["status", "assigned_to"])

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            f"{self.detail_url}complete/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست جلوگیری از لغو دوباره درخواست لغوشده
    def test_cancelled_request_cannot_be_cancelled_again(self):
        self.request.status = GuestRequest.Status.CANCELLED
        self.request.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            f"{self.detail_url}cancel/",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

@override_settings(
    REST_FRAMEWORK={
        "DEFAULT_THROTTLE_CLASSES": [],
        "DEFAULT_THROTTLE_RATES": {},
    }
)

class GuestRequestConcurrencyTests(TransactionTestCase):

    def setUp(self):
        self.housekeeping_1 = User.objects.create_user(
            username="concurrent_housekeeping_1",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )
        self.housekeeping_2 = User.objects.create_user(
            username="concurrent_housekeeping_2",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )

        self.guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )

        self.room = Room.objects.create(
            number="704",
            floor=7,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
        )

        self.guest_request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            request_type=GuestRequest.RequestType.CLEANING,
            description="Concurrent cleaning request",
        )

        self.start_url = reverse(
            "guest-request-detail",
            args=[self.guest_request.pk],
        ) + "start/"

    # تست جلوگیری از تصاحب هم‌زمان یک درخواست توسط دو کارمند
    def test_two_employees_cannot_claim_same_request_concurrently(self):
        barrier = Barrier(2)

        def start_request(user_id):
            close_old_connections()

            try:
                user = User.objects.get(pk=user_id)

                client = APIClient()
                client.force_authenticate(user=user)

                # هر دو درخواست قبل از شروع عملیات منتظر می‌مانند.
                barrier.wait(timeout=15)

                response = client.post(self.start_url)

                return response.status_code

            finally:
                connections.close_all()

        with ThreadPoolExecutor(max_workers=2) as executor:
            future_1 = executor.submit(
                start_request,
                self.housekeeping_1.pk,
            )
            future_2 = executor.submit(
                start_request,
                self.housekeeping_2.pk,
            )

            results = [
                future_1.result(timeout=30),
                future_2.result(timeout=30),
            ]

        # فقط یکی از دو کارمند باید بتواند درخواست را شروع کند.
        self.assertEqual(
            results.count(status.HTTP_200_OK),
            1,
        )

        # درخواست دوم ممکن است پس از شروع درخواست اول، وضعیت ۴۰۰ یا ۴۰۴ بگیرد.
        self.assertEqual(
            results.count(400) + results.count(404),
            1,
        )

        self.guest_request.refresh_from_db()

        # درخواست باید در حال انجام و فقط به یکی از دو کارمند واگذار شده باشد.
        self.assertEqual(
            self.guest_request.status,
            GuestRequest.Status.IN_PROGRESS,
        )
        self.assertIn(
            self.guest_request.assigned_to_id,
            [
                self.housekeeping_1.pk,
                self.housekeeping_2.pk,
            ],
        )

class PublicGuestRequestAPITests(APITestCase):
    def setUp(self):
        self.guest = Guest.objects.create(
            first_name="Reza",
            last_name="Ahmadi",
            phone="09122222222",
        )
        self.room = Room.objects.create(
            number="704",
            floor=7,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=600000,
        )
        self.other_room = Room.objects.create(
            number="705",
            floor=7,
            room_type="SINGLE",
            capacity=1,
            price_per_night=300000,
        )
        self.qr_token = create_room_qr_token(self.room)
        self.today = date.today()

        self.reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today - timedelta(days=1),
            check_out=self.today + timedelta(days=2),
            number_of_guests=2,
            status=Reservation.Status.CHECKED_IN,
        )

        self.submit_url = reverse("public-guest-request")
        self.payload = {
            "room_id": self.room.pk,
            "qr_token": self.qr_token,
            "request_type": GuestRequest.RequestType.SUPPLIES,
            "description": "Please bring two towels",
        }

    # تست ثبت درخواست عمومی از طریق QR در زمان اقامت فعال
    def test_public_guest_can_submit_request_during_active_stay(self):
        response = self.client.post(
            self.submit_url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertIn("tracking_code", response.data)

        request = GuestRequest.objects.get(pk=response.data["request_id"])
        self.assertEqual(request.guest, self.guest)
        self.assertEqual(request.room, self.room)
        self.assertEqual(request.reservation, self.reservation)
        self.assertTrue(request.tracking_code)

    # تست ثبت درخواست بدون نیاز به حساب کاربری مهمان
    def test_public_submission_does_not_require_authentication(self):
        response = self.client.post(
            self.submit_url,
            self.payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        # تست رد درخواست بدون توکن QR
    def test_request_without_qr_token_is_rejected(self):
        payload = {
            key: value
            for key, value in self.payload.items()
            if key != "qr_token"
        }

        response = self.client.post(
            self.submit_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست رد درخواست با توکن QR نامعتبر
    def test_request_with_invalid_qr_token_is_rejected(self):
        response = self.client.post(
            self.submit_url,
            {
                **self.payload,
                "qr_token": "invalid-qr-token",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست جلوگیری از استفاده از توکن QR اتاق دیگر
    def test_request_with_another_room_qr_token_is_rejected(self):
        another_room_token = create_room_qr_token(self.other_room)

        response = self.client.post(
            self.submit_url,
            {
                **self.payload,
                "qr_token": another_room_token,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست رد توکن QR قبلی پس از تغییر شناسه محرمانه اتاق
    def test_request_with_old_qr_token_after_rotation_is_rejected(self):
        self.room.qr_nonce = uuid4()
        self.room.save(update_fields=["qr_nonce"])

        response = self.client.post(
            self.submit_url,
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست رد ثبت درخواست عمومی با QR قبلی پس از غیرفعال‌سازی اتاق
    def test_request_with_old_qr_token_for_inactive_room_is_rejected(self):
        self.room.is_active = False
        self.room.save()

        response = self.client.post(
            self.submit_url,
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertFalse(
            GuestRequest.objects.filter(room=self.room).exists()
        )

    # تست رد ثبت درخواست عمومی حتی با توکن جدید برای اتاق غیرفعال
    def test_request_with_new_qr_token_for_inactive_room_is_rejected(self):
        self.room.is_active = False
        self.room.save()

        payload = {
            **self.payload,
            "qr_token": create_room_qr_token(self.room),
        }

        response = self.client.post(
            self.submit_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertFalse(
            GuestRequest.objects.filter(room=self.room).exists()
        )

    # تست رد درخواست برای اتاق ناموجود
    def test_request_for_nonexistent_room_is_rejected(self):
        payload = {
            **self.payload,
            "room_id": 999999,
        }

        response = self.client.post(
            self.submit_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # تست رد درخواست برای اتاق بدون اقامت فعال
    def test_request_without_active_stay_is_rejected(self):
        self.reservation.status = Reservation.Status.CHECKED_OUT
        self.reservation.save(update_fields=["status"])

        response = self.client.post(
            self.submit_url,
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # تست جلوگیری از ثبت درخواست در صورت وجود چند اقامت فعال برای یک اتاق
    def test_request_is_rejected_when_multiple_active_stays_exist(self):
        another_guest = Guest.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09123333333",
        )

        Reservation.objects.create(
            guest=another_guest,
            room=self.room,
            check_in=self.today - timedelta(days=1),
            check_out=self.today + timedelta(days=3),
            number_of_guests=1,
            status=Reservation.Status.CHECKED_IN,
        )

        response = self.client.post(
            self.submit_url,
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_409_CONFLICT,
        )

    # تست رد درخواست با توضیحات خالی
    def test_empty_description_is_rejected(self):
        response = self.client.post(
            self.submit_url,
            {**self.payload, "description": "   "},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # تست رد درخواست با نوع نامعتبر
    def test_invalid_request_type_is_rejected(self):
        response = self.client.post(
            self.submit_url,
            {**self.payload, "request_type": "INVALID"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # تست رد درخواست بدون شناسه اتاق
    def test_missing_room_id_is_rejected(self):
        payload = {
            "request_type": GuestRequest.RequestType.SUPPLIES,
            "description": "Need towels",
        }

        response = self.client.post(
            self.submit_url,
            payload,
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # تست پیگیری درخواست با کد معتبر در زمان اقامت فعال
    def test_tracking_request_with_valid_code(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            reservation=self.reservation,
            request_type=GuestRequest.RequestType.SUPPLIES,
            description="Two towels",
        )

        response = self.client.get(
            reverse(
                "public-guest-request-track",
                args=[request.tracking_code],
            )
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["tracking_code"],
            request.tracking_code,
        )
        self.assertEqual(response.data["description"], "Two towels")

    # تست رد پیگیری بدون کد
    def test_tracking_without_code_is_rejected(self):
        response = self.client.get(
            "/api/public-guest-requests/track/"
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # تست رد پیگیری با کد نامعتبر
    def test_tracking_with_invalid_code_is_not_found(self):
        response = self.client.get(
            reverse(
                "public-guest-request-track",
                args=["invalid-tracking-code"],
            )
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # تست جلوگیری از پیگیری پس از پایان اقامت
    def test_tracking_is_unavailable_after_checkout(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            reservation=self.reservation,
            request_type=GuestRequest.RequestType.SUPPLIES,
            description="Two towels",
        )

        self.reservation.status = Reservation.Status.CHECKED_OUT
        self.reservation.save(update_fields=["status"])

        response = self.client.get(
            reverse(
                "public-guest-request-track",
                args=[request.tracking_code],
            )
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # تست رد درخواست در روز قبل از شروع اقامت
    def test_request_before_checkin_date_is_rejected(self):
        self.reservation.check_in = self.today + timedelta(days=1)
        self.reservation.save(update_fields=["check_in"])

        response = self.client.post(
            self.submit_url,
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست رد درخواست در تاریخ خروج
    def test_request_on_checkout_date_is_rejected(self):
        self.reservation.check_out = self.today
        self.reservation.save(update_fields=["check_out"])

        response = self.client.post(
            self.submit_url,
            self.payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # تست جلوگیری از پیگیری درخواست بدون Reservation معتبر
    def test_tracking_request_without_reservation_is_not_found(self):
        request = GuestRequest.objects.create(
            guest=self.guest,
            room=self.room,
            reservation=None,
            request_type=GuestRequest.RequestType.SUPPLIES,
            description="Two towels",
        )

        response = self.client.get(
            reverse(
                "public-guest-request-track",
                args=[request.tracking_code],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        # تست اعمال محدودیت تعداد درخواست‌های عمومی
    @override_settings(
        REST_FRAMEWORK={
            "DEFAULT_THROTTLE_CLASSES": [
                "rest_framework.throttling.AnonRateThrottle",
            ],
            "DEFAULT_THROTTLE_RATES": {
                "anon": "2/hour",
            },
        },
        CACHES={
            "default": {
                "BACKEND": (
                    "django.core.cache.backends.locmem.LocMemCache"
                ),
                "LOCATION": "guest-request-throttle-tests",
            }
        },
    )
    # تست اعمال محدودیت تعداد درخواست‌های عمومی
    @patch.object(
        AnonRateThrottle,
        "THROTTLE_RATES",
        {"anon": "2/hour"},
    )
    def test_public_guest_request_throttle(self):
        from django.core.cache import cache

        cache.clear()

        try:
            first_response = self.client.post(
                self.submit_url,
                self.payload,
                format="json",
            )

            second_response = self.client.post(
                self.submit_url,
                self.payload,
                format="json",
            )

            third_response = self.client.post(
                self.submit_url,
                self.payload,
                format="json",
            )

            self.assertEqual(
                first_response.status_code,
                status.HTTP_201_CREATED,
            )

            self.assertEqual(
                second_response.status_code,
                status.HTTP_201_CREATED,
            )

            self.assertEqual(
                third_response.status_code,
                status.HTTP_429_TOO_MANY_REQUESTS,
            )

        finally:
            cache.clear()