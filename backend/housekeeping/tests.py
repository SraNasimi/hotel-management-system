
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
from unittest.mock import patch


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

    # بررسی حفظ وضعیت تعمیر اتاق پس از تکمیل نظافت در صورت وجود تیکت تعمیر فعال
    def test_complete_task_keeps_room_in_maintenance_if_active_ticket_exists(self):
        from maintenance.models import MaintenanceTicket

        # ایجاد تیکت تعمیر فعال برای اتاق
        ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken air conditioner",
            description="The air conditioner is not working.",
            priority=MaintenanceTicket.Priority.HIGH,
            status=MaintenanceTicket.Status.OPEN,
            reported_by=self.employee,
        )

        self.room.refresh_from_db()

        # اطمینان از اینکه اتاق به دلیل تیکت تعمیر در وضعیت تعمیر است
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.MAINTENANCE,
        )

        # ایجاد وظیفه نظافت در حال انجام
        task = HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.IN_PROGRESS,
            assigned_to=self.employee,
        )

        # تکمیل وظیفه نظافت
        task.complete_task(actor=self.employee)

        task.refresh_from_db()
        self.room.refresh_from_db()
        ticket.refresh_from_db()

        # بررسی تکمیل وظیفه نظافت
        self.assertEqual(
            task.status,
            HousekeepingTask.Status.COMPLETED,
        )

        # بررسی فعال ماندن تیکت تعمیر
        self.assertEqual(
            ticket.status,
            MaintenanceTicket.Status.OPEN,
        )

        # بررسی اینکه اتاق همچنان در وضعیت تعمیر باقی مانده است
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.MAINTENANCE,
        )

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

    # بررسی بازگشت تمام تغییرات دیتابیس در صورت خطا هنگام ثبت رویداد تکمیل نظافت
    @patch(
        "housekeeping.models.create_timeline_event",
        side_effect=Exception("Timeline error"),
    )
    def test_complete_task_rolls_back_if_timeline_event_fails(self, mock_timeline):
        task = HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.IN_PROGRESS,
            assigned_to=self.employee,
        )

        with self.assertRaises(Exception):
            task.complete_task(actor=self.employee)

        task.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(
            task.status,
            HousekeepingTask.Status.IN_PROGRESS,
        )
        self.assertIsNone(task.completed_at)
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.CLEANING,
        )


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
        # ساخت کاربر تعمیرات برای بررسی محدودیت دسترسی به وظایف نظافت
        self.maintenance = User.objects.create_user(
            username="housekeeping_maintenance",
            password="TestPass123!",
            role="MAINTENANCE",
        )

        # ساخت کاربر انبار برای بررسی محدودیت دسترسی به وظایف نظافت
        self.inventory = User.objects.create_user(
            username="housekeeping_inventory",
            password="TestPass123!",
            role="INVENTORY",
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

    # بررسی اینکه کارمند تعمیرات اجازه مشاهده فهرست وظایف نظافت را ندارد
    def test_maintenance_cannot_list_tasks(self):
        self.client.force_authenticate(user=self.maintenance)
        response = self.client.get(self.list_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی اینکه کارمند انبار اجازه مشاهده فهرست وظایف نظافت را ندارد
    def test_inventory_cannot_list_tasks(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.get(self.list_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی اینکه کارمند نظافت نمی‌تواند جزئیات وظیفه تخصیص‌یافته به همکار را ببیند
    def test_housekeeping_employee_cannot_retrieve_other_employee_task(self):
        self.client.force_authenticate(user=self.other_employee)
        response = self.client.get(self.detail_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی اینکه کارمند نظافت نمی‌تواند وظیفه تخصیص‌یافته به همکار را شروع کند
    def test_housekeeping_employee_cannot_start_other_employee_task(self):
        self.client.force_authenticate(user=self.other_employee)
        response = self.client.post(
            reverse("housekeeping-start", args=[self.task.id])
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی اینکه کارمند نظافت نمی‌تواند وظیفه در حال اجرای همکار را تکمیل کند
    def test_housekeeping_employee_cannot_complete_other_employee_task(self):
        self.task.status = HousekeepingTask.Status.IN_PROGRESS
        self.task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.other_employee)
        response = self.client.post(
            reverse("housekeeping-complete", args=[self.task.id])
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی اینکه کارمند نظافت اجازه ویرایش وظایف را ندارد
    def test_housekeeping_employee_cannot_update_task(self):
        self.client.force_authenticate(user=self.employee)
        response = self.client.patch(
            self.detail_url,
            {"notes": "Unauthorized change"},
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.task.refresh_from_db()
        self.assertNotEqual(self.task.notes, "Unauthorized change")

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

    # بررسی جلوگیری از ایجاد وظیفه جدید برای اتاق غیرفعال
    def test_manager_cannot_create_task_for_inactive_room(self):
        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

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

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(
            HousekeepingTask.objects.filter(
                room=self.room,
                notes="Clean the room",
            ).exists()
        )

    # بررسی امکان ادامه شروع و تکمیل وظیفه قبلی پس از غیرفعال‌شدن اتاق
    def test_existing_task_can_be_started_and_completed_after_room_deactivation(self):
        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        self.client.force_authenticate(user=self.employee)

        start_response = self.client.post(
            reverse("housekeeping-start", args=[self.task.id])
        )
        self.assertEqual(
            start_response.status_code,
            status.HTTP_200_OK,
        )

        complete_response = self.client.post(
            reverse("housekeeping-complete", args=[self.task.id])
        )
        self.assertEqual(
            complete_response.status_code,
            status.HTTP_200_OK,
        )

        self.task.refresh_from_db()
        self.assertEqual(
            self.task.status,
            HousekeepingTask.Status.COMPLETED,
        )

    # بررسی حفظ وظیفه و چک‌لیست قبلی پس از غیرفعال‌سازی اتاق
    def test_room_deactivation_preserves_existing_task_and_checklist(self):
        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )

        self.room.is_active = False
        self.room.save(update_fields=["is_active"])

        self.task.refresh_from_db()
        item.refresh_from_db()

        self.assertTrue(
            HousekeepingTask.objects.filter(pk=self.task.pk).exists()
        )
        self.assertTrue(
            HousekeepingChecklistItem.objects.filter(pk=item.pk).exists()
        )
        self.assertEqual(item.task_id, self.task.id)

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

    # بررسی امکان برداشتن تیک آیتم چک‌لیست توسط کارمند مسئول وظیفه
    def test_assigned_employee_can_uncomplete_checklist_item(self):
        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )
        item.mark_completed(self.employee)

        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            reverse(
                "housekeeping-uncomplete-checklist-item",
                args=[self.task.id, item.id],
            )
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        item.refresh_from_db()
        self.assertFalse(item.is_completed)
        self.assertIsNone(item.completed_at)
        self.assertIsNone(item.completed_by)

    # بررسی امکان برداشتن تیک آیتم چک‌لیست توسط مدیر
    def test_manager_can_uncomplete_checklist_item(self):
        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )
        item.mark_completed(self.employee)

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "housekeeping-uncomplete-checklist-item",
                args=[self.task.id, item.id],
            )
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        item.refresh_from_db()
        self.assertFalse(item.is_completed)
        self.assertIsNone(item.completed_at)
        self.assertIsNone(item.completed_by)

    # بررسی جلوگیری از برداشتن تیک آیتم چک‌لیست توسط کارمند غیرمسئول
    def test_other_employee_cannot_uncomplete_checklist_item(self):
        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )
        item.mark_completed(self.employee)

        self.client.force_authenticate(user=self.other_employee)
        response = self.client.post(
            reverse(
                "housekeeping-uncomplete-checklist-item",
                args=[self.task.id, item.id],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

        item.refresh_from_db()
        self.assertTrue(item.is_completed)

    # بررسی جلوگیری از برداشتن تیک آیتمی که از قبل تکمیل نشده است
    def test_incomplete_checklist_item_cannot_be_uncompleted(self):
        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )

        self.client.force_authenticate(user=self.employee)
        response = self.client.post(
            reverse(
                "housekeeping-uncomplete-checklist-item",
                args=[self.task.id, item.id],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از تغییر چک‌لیست وظیفه تکمیل‌شده
    def test_completed_task_checklist_item_cannot_be_uncompleted(self):
        self.task.status = HousekeepingTask.Status.COMPLETED
        self.task.save(update_fields=["status"])

        item = HousekeepingChecklistItem.objects.create(
            task=self.task,
            title="Clean bathroom",
        )
        item.mark_completed(self.employee)

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse(
                "housekeeping-uncomplete-checklist-item",
                args=[self.task.id, item.id],
            )
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        item.refresh_from_db()
        self.assertTrue(item.is_completed)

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

    def test_housekeeping_employee_cannot_delete_incomplete_task(self):
        self.client.force_authenticate(user=self.employee)
        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
            HousekeepingTask.objects.filter(
                pk=self.task.pk
            ).exists()
        )

    # بررسی ارسال فقط یک اعلان به کارمند مسئول هنگام ایجاد وظیفه تخصیص‌یافته
    def test_assigned_task_sends_notification_only_to_assigned_employee(self):
        from notifications.models import Notification

        # حذف اعلان‌های قبلی برای مستقل بودن نتیجه تست
        Notification.objects.filter(
            recipient__in=[self.employee, self.other_employee],
            title="New Housekeeping Task",
        ).delete()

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

        assigned_notifications = Notification.objects.filter(
            recipient=self.employee,
            title="New Housekeeping Task",
        )

        other_notifications = Notification.objects.filter(
            recipient=self.other_employee,
            title="New Housekeeping Task",
        )

        self.assertEqual(assigned_notifications.count(), 1)
        self.assertEqual(other_notifications.count(), 0)

    # بررسی ارسال یک اعلان به تمام کارمندان نظافت برای وظیفه بدون مسئول
    def test_unassigned_task_sends_notification_to_all_housekeeping_employees(self):
        from notifications.models import Notification

        # حذف اعلان‌های قبلی برای مستقل بودن نتیجه تست
        Notification.objects.filter(
            recipient__in=[self.employee, self.other_employee],
            title="New Housekeeping Task",
        ).delete()

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "room": self.room.id,
                "notes": "Clean the room",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        for employee in [self.employee, self.other_employee]:
            notifications = Notification.objects.filter(
                recipient=employee,
                title="New Housekeeping Task",
            )

            self.assertEqual(notifications.count(), 1)

        # بررسی ارسال یک اعلان به مسئول جدید پس از تغییر مسئول وظیفه
    def test_changing_assignee_sends_notification_to_new_employee(self):
        from notifications.models import Notification

        # حذف اعلان‌های قبلی برای مستقل بودن نتیجه تست
        Notification.objects.filter(
            recipient__in=[self.employee, self.other_employee],
            title="New Housekeeping Task",
        ).delete()

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"assigned_to": self.other_employee.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assertEqual(
            Notification.objects.filter(
                recipient=self.other_employee,
                title="New Housekeeping Task",
            ).count(),
            1,
        )

        self.assertEqual(
            Notification.objects.filter(
                recipient=self.employee,
                title="New Housekeeping Task",
            ).count(),
            0,
        )

        self.task.refresh_from_db()
        self.assertEqual(self.task.assigned_to, self.other_employee)

        # بررسی جلوگیری از ارسال اعلان در صورت تغییر نکردن مسئول وظیفه
    def test_unchanged_assignee_does_not_send_notification(self):
        from notifications.models import Notification

        # حذف اعلان‌های قبلی برای مستقل بودن نتیجه تست
        Notification.objects.filter(
            recipient__in=[self.employee, self.other_employee],
            title="New Housekeeping Task",
        ).delete()

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"notes": "Updated cleaning notes"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assertEqual(
            Notification.objects.filter(
                title="New Housekeeping Task",
            ).count(),
            0,
        )

        # بررسی حذف مسئول وظیفه بدون ارسال اعلان جدید
    def test_removing_assignee_does_not_send_notification(self):
        from notifications.models import Notification

        # حذف اعلان‌های قبلی برای مستقل بودن نتیجه تست
        Notification.objects.filter(
            recipient__in=[self.employee, self.other_employee],
            title="New Housekeeping Task",
        ).delete()

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"assigned_to": None},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.task.refresh_from_db()
        self.assertIsNone(self.task.assigned_to)

        self.assertEqual(
            Notification.objects.filter(
                title="New Housekeeping Task",
            ).count(),
            0,
        )

        # بررسی جلوگیری از افزودن آیتم چک‌لیست به وظیفه تکمیل‌شده
    def test_manager_cannot_add_checklist_item_to_completed_task(self):
        self.task.status = HousekeepingTask.Status.COMPLETED
        self.task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse(
                "housekeeping-add-checklist-item",
                args=[self.task.id],
            ),
            {"title": "Clean bathroom"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertFalse(
            self.task.checklist_items.filter(
                title="Clean bathroom"
            ).exists()
        )

        # بررسی جلوگیری از ویرایش کامل وظیفه تکمیل‌شده توسط مدیر
    def test_manager_cannot_update_completed_task(self):
        self.task.status = HousekeepingTask.Status.COMPLETED
        self.task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.put(
            self.detail_url,
            {
                "room": self.room.id,
                "assigned_to": self.employee.id,
                "notes": "Updated notes",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.task.refresh_from_db()
        self.assertNotEqual(self.task.notes, "Updated notes")

        # بررسی جلوگیری از ویرایش جزئی وظیفه تکمیل‌شده توسط مدیر
    def test_manager_cannot_partial_update_completed_task(self):
        self.task.status = HousekeepingTask.Status.COMPLETED
        self.task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"notes": "Updated notes"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.task.refresh_from_db()
        self.assertNotEqual(self.task.notes, "Updated notes")

        # بررسی امکان حذف وظیفه ناتمام توسط مدیر
    def test_manager_can_delete_incomplete_task(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            HousekeepingTask.objects.filter(
                pk=self.task.pk
            ).exists()
        )

        # بررسی به‌روزرسانی وضعیت اتاق پس از حذف آخرین وظیفه فعال نظافت
    def test_deleting_last_active_task_refreshes_room_status(self):
        self.room.status = Room.RoomStatus.CLEANING
        self.room.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.room.refresh_from_db()

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

    # بررسی بازگشت ایجاد وظیفه و اعلان در صورت خطا هنگام ثبت رویداد Timeline
    def test_create_task_rolls_back_if_timeline_event_fails(self):
        from notifications.models import Notification

        initial_task_count = HousekeepingTask.objects.count()
        initial_notification_count = Notification.objects.count()

        self.client.force_authenticate(user=self.manager)

        with patch(
            "housekeeping.views.create_timeline_event",
            side_effect=RuntimeError("Timeline error"),
        ):
            with self.assertRaises(RuntimeError):
                self.client.post(
                    self.list_url,
                    {
                        "room": self.room.id,
                        "assigned_to": self.employee.id,
                        "notes": "Rollback test",
                    },
                    format="json",
                )

        self.assertEqual(
            HousekeepingTask.objects.count(),
            initial_task_count,
        )

        self.assertEqual(
            Notification.objects.count(),
            initial_notification_count,
        )

        # بررسی بازگشت تغییر مسئول و اعلان در صورت خطا هنگام ثبت رویداد تخصیص
    def test_update_task_rolls_back_if_timeline_event_fails(self):
        from notifications.models import Notification

        initial_notification_count = Notification.objects.count()

        self.client.force_authenticate(user=self.manager)

        with patch(
            "housekeeping.views.create_timeline_event",
            side_effect=RuntimeError("Timeline error"),
        ):
            with self.assertRaises(RuntimeError):
                self.client.patch(
                    self.detail_url,
                    {"assigned_to": self.other_employee.id},
                    format="json",
                )

        self.task.refresh_from_db()

        self.assertEqual(
            self.task.assigned_to,
            self.employee,
        )

        self.assertEqual(
            Notification.objects.count(),
            initial_notification_count,
        )

        # بررسی به‌روزرسانی وضعیت اتاق قبلی و جدید هنگام انتقال وظیفه نظافت
    def test_changing_task_room_updates_both_room_statuses(self):
        from rooms.models import Room

        new_room = Room.objects.create(
            number="9999",
            floor=1,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"room": new_room.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()
        new_room.refresh_from_db()
        self.task.refresh_from_db()

        self.assertEqual(self.task.room, new_room)

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

        self.assertEqual(
            new_room.status,
            Room.RoomStatus.CLEANING,
        )

    # بررسی تغییر وضعیت اتاق به CLEANING هنگام شروع وظیفه نظافت
    def test_starting_task_changes_room_status_to_cleaning(self):
        self.room.status = Room.RoomStatus.AVAILABLE
        self.room.save(update_fields=["status"])

        self.client.force_authenticate(user=self.employee)

        response = self.client.post(
            reverse("housekeeping-start", args=[self.task.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.CLEANING,
        )

        # بررسی باقی‌ماندن اتاق در وضعیت CLEANING پس از تکمیل یکی از چند وظیفه فعال
    def test_completing_one_of_multiple_active_tasks_keeps_room_cleaning(self):
        self.task.status = HousekeepingTask.Status.IN_PROGRESS
        self.task.save(update_fields=["status"])

        second_task = HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
        )

        self.room.status = Room.RoomStatus.CLEANING
        self.room.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse("housekeeping-complete", args=[self.task.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.task.refresh_from_db()
        second_task.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(
            self.task.status,
            HousekeepingTask.Status.COMPLETED,
        )

        self.assertEqual(
            second_task.status,
            HousekeepingTask.Status.PENDING,
        )

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.CLEANING,
        )