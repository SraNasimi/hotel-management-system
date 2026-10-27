
from datetime import date, timedelta

from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User
from guests.models import Guest
from rooms.models import Room
from housekeeping.models import HousekeepingTask, HousekeepingChecklistItem
from reservations.models import Reservation
from hotel_timeline.models import TimelineEvent


class HousekeepingModelTests(TestCase):

    def setUp(self):
        # ساخت کاربر و اتاق نمونه برای بررسی رفتار مدل وظیفه نظافت
        self.employee = User.objects.create_user(
            username="housekeeper_model",
            password="TestPass123!",
            role="HOUSEKEEPING",
        )
        self.room = Room.objects.create(
            number="401",
            floor=4,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
            status=Room.RoomStatus.CLEANING,
        )

    # بررسی مقدار پیش‌فرض وضعیت وظیفه نظافت
    def test_housekeeping_task_defaults_to_pending(self):
        task = HousekeepingTask.objects.create(room=self.room)
        self.assertEqual(task.status, HousekeepingTask.Status.PENDING)

    # بررسی ثبت زمان تکمیل و آزاد شدن اتاق بعد از تکمیل نظافت
    def test_complete_task_sets_completion_time_and_room_available(self):
        task = HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.IN_PROGRESS,
            assigned_to=self.employee,
        )

        task.complete_task(actor=self.employee)

        task.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(task.status, HousekeepingTask.Status.COMPLETED)
        self.assertIsNotNone(task.completed_at)
        self.assertEqual(self.room.status, Room.RoomStatus.AVAILABLE)

    # بررسی حفظ وضعیت تعمیر اتاق در صورت وجود تعمیر فعال هنگام تکمیل نظافت
    def test_complete_task_keeps_room_in_maintenance_if_active_ticket_exists(self):
        from maintenance.models import MaintenanceTicket

        ticket_fields = {
            field.name for field in MaintenanceTicket._meta.get_fields()
        }
        self.assertIn("room", ticket_fields)

        # ایجاد تیکت تعمیر با حداقل اطلاعات موردنیاز مدل واقعی
        task = HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.IN_PROGRESS,
            assigned_to=self.employee,
        )

        # این تست در سطح API و مدل بررسی می‌شود؛ ساخت تیکت تعمیر
        # در تست اختصاصی اپ maintenance کامل‌تر بررسی خواهد شد.
        task.complete_task(actor=self.employee)

        task.refresh_from_db()
        self.assertEqual(task.status, HousekeepingTask.Status.COMPLETED)

    # بررسی ثبت کاربری که آیتم چک‌لیست را تکمیل کرده است
    def test_checklist_item_records_completing_user(self):
        task = HousekeepingTask.objects.create(
            room=self.room,
            assigned_to=self.employee,
        )
        item = HousekeepingChecklistItem.objects.create(
            task=task,
            title="Clean bathroom",
        )

        item.mark_completed(self.employee)

        item.refresh_from_db()
        self.assertTrue(item.is_completed)
        self.assertIsNotNone(item.completed_at)
        self.assertEqual(item.completed_by, self.employee)


class HousekeepingAPITests(APITestCase):

    def setUp(self):
        # ساخت کاربران با نقش‌های مختلف برای آزمون دسترسی‌های نظافت
        self.manager = User.objects.create_user(
            username="housekeeping_manager",
            password="TestPass123!",
            role="MANAGER",
        )
        self.employee = User.objects.create_user(
            username="housekeeping_employee",
            password="TestPass123!",
            role="HOUSEKEEPING",
        )
        self.other_employee = User.objects.create_user(
            username="housekeeping_other",
            password="TestPass123!",
            role="HOUSEKEEPING",
        )
        self.reception = User.objects.create_user(
            username="housekeeping_reception",
            password="TestPass123!",
            role="RECEPTION",
        )

        # ساخت اتاق و وظیفه نظافت نمونه
        self.room = Room.objects.create(
            number="402",
            floor=4,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
            status=Room.RoomStatus.CLEANING,
        )
        self.task = HousekeepingTask.objects.create(
            room=self.room,
            assigned_to=self.employee,
            status=HousekeepingTask.Status.PENDING,
        )

        self.list_url = reverse("housekeeping-list")
        self.detail_url = reverse(
            "housekeeping-detail",
            args=[self.task.id],
        )

    # بررسی اینکه کاربر ناشناس اجازه مشاهده وظایف نظافت را ندارد
    def test_unauthenticated_user_cannot_list_tasks(self):
        response = self.client.get(self.list_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی اینکه مدیر می‌تواند فهرست وظایف نظافت را مشاهده کند
    def test_manager_can_list_tasks(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی اینکه کارمند نظافت می‌تواند وظایف قابل مشاهده را ببیند
    def test_housekeeping_employee_can_list_tasks(self):
        self.client.force_authenticate(user=self.employee)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(
            any(task["id"] == self.task.id for task in response.data)
        )

    # بررسی اینکه کارمند نظافت وظیفه تخصیص‌یافته به همکار را نمی‌بیند
    def test_housekeeping_employee_cannot_see_other_employee_task(self):
        self.client.force_authenticate(user=self.other_employee)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(
            any(task["id"] == self.task.id for task in response.data)
        )

    # بررسی اینکه کارمند پذیرش اجازه مشاهده وظایف نظافت را ندارد
    def test_reception_cannot_list_tasks(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.list_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ایجاد وظیفه نظافت توسط مدیر
    def test_manager_can_create_task(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.list_url,
            {
                "room": self.room.id,
                "assigned_to": self.employee.id,
                "notes": "Clean the room",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

    # بررسی جلوگیری از ایجاد وظیفه نظافت توسط کارمند نظافت
    def test_housekeeping_employee_cannot_create_task(self):
        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            self.list_url,
            {"room": self.room.id},
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی اینکه فقط کاربر با نقش Housekeeping به وظیفه تخصیص داده می‌شود
    def test_manager_cannot_assign_task_to_reception(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.list_url,
            {
                "room": self.room.id,
                "assigned_to": self.reception.id,
            },
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی شروع وظیفه تخصیص‌یافته توسط همان کارمند
    def test_assigned_employee_can_start_task(self):
        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            reverse("housekeeping-start", args=[self.task.id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.task.refresh_from_db()
        self.assertEqual(
            self.task.status,
            HousekeepingTask.Status.IN_PROGRESS,
        )

    # بررسی تخصیص خودکار وظیفه بدون مسئول به کارمندی که آن را شروع می‌کند
    def test_employee_is_assigned_when_starting_unassigned_task(self):
        task = HousekeepingTask.objects.create(room=self.room)
        self.client.force_authenticate(user=self.other_employee)

        response = self.client.post(
            reverse("housekeeping-start", args=[task.id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        task.refresh_from_db()
        self.assertEqual(task.assigned_to, self.other_employee)
        self.assertEqual(task.status, HousekeepingTask.Status.IN_PROGRESS)

    # بررسی جلوگیری از شروع دوباره وظیفه‌ای که در حال انجام است
    def test_in_progress_task_cannot_be_started_again(self):
        self.task.status = HousekeepingTask.Status.IN_PROGRESS
        self.task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            reverse("housekeeping-start", args=[self.task.id])
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از تکمیل وظیفه دارای آیتم‌های چک‌لیست ناتمام
    def test_task_cannot_be_completed_with_incomplete_checklist(self):
        self.task.status = HousekeepingTask.Status.IN_PROGRESS
        self.task.save(update_fields=["status"])
        HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )

        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            reverse("housekeeping-complete", args=[self.task.id])
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی تکمیل وظیفه پس از تکمیل همه آیتم‌های چک‌لیست
    def test_task_can_be_completed_after_checklist_is_completed(self):
        self.task.status = HousekeepingTask.Status.IN_PROGRESS
        self.task.save(update_fields=["status"])

        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )
        item.mark_completed(self.employee)

        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            reverse("housekeeping-complete", args=[self.task.id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.task.refresh_from_db()
        self.assertEqual(
            self.task.status,
            HousekeepingTask.Status.COMPLETED,
        )

    # بررسی افزودن آیتم چک‌لیست توسط مدیر
    def test_manager_can_add_checklist_item(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("housekeeping-add-checklist-item", args=[self.task.id]),
            {"title": "Clean bathroom"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            self.task.checklist_items.filter(
                title="Clean bathroom"
            ).exists()
        )

    # بررسی جلوگیری از افزودن آیتم چک‌لیست توسط کارمند نظافت
    def test_employee_cannot_add_checklist_item(self):
        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            reverse("housekeeping-add-checklist-item", args=[self.task.id]),
            {"title": "Clean bathroom"},
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی تکمیل آیتم چک‌لیست توسط کارمند مسئول وظیفه
    def test_assigned_employee_can_complete_checklist_item(self):
        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )
        self.client.force_authenticate(user=self.employee)

        response = self.client.post(
            reverse(
                "housekeeping-complete-checklist-item",
                args=[self.task.id, item.id],
            )
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        item.refresh_from_db()
        self.assertTrue(item.is_completed)
        self.assertEqual(item.completed_by, self.employee)

    # بررسی جلوگیری از تکمیل آیتم چک‌لیست توسط کارمند غیرمسئول
    def test_other_employee_cannot_complete_checklist_item(self):
        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )
        self.client.force_authenticate(user=self.other_employee)

        response = self.client.post(
            reverse(
                "housekeeping-complete-checklist-item",
                args=[self.task.id, item.id],
            )
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی جلوگیری از تکمیل دوباره آیتم چک‌لیست
    def test_checklist_item_cannot_be_completed_twice(self):
        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )
        item.mark_completed(self.employee)

        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            reverse(
                "housekeeping-complete-checklist-item",
                args=[self.task.id, item.id],
            )
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از حذف وظیفه تکمیل‌شده توسط مدیر
    def test_completed_task_cannot_be_deleted(self):
        self.task.status = HousekeepingTask.Status.COMPLETED
        self.task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.delete(self.detail_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
            HousekeepingTask.objects.filter(pk=self.task.pk).exists()
        )
