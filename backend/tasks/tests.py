
from datetime import timedelta

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework import status
from rest_framework.test import APIClient

from users.models import User, MaintenanceSkill
from tasks.models import Task


class TaskModelTests(TestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

    # بررسی مقادیر پیش‌فرض اولویت و وضعیت وظیفه
    def test_task_default_values(self):
        task = Task.objects.create(
            title="Test task",
            created_by=self.manager,
        )

        self.assertEqual(task.priority, Task.Priority.MEDIUM)
        self.assertEqual(task.status, Task.Status.PENDING)
        self.assertIsNone(task.assigned_to)
        self.assertIsNone(task.completed_at)

    # بررسی نمایش عنوان وظیفه به‌صورت رشته
    def test_task_string_representation(self):
        task = Task.objects.create(
            title="Repair air conditioner",
            created_by=self.manager,
        )

        self.assertEqual(str(task), "Repair air conditioner")

    # بررسی ذخیره توضیحات و تاریخ سررسید وظیفه
    def test_task_optional_fields(self):
        due_date = timezone.now() + timedelta(days=2)

        task = Task.objects.create(
            title="Prepare room",
            description="Prepare room for guest",
            created_by=self.manager,
            due_date=due_date,
            priority=Task.Priority.HIGH,
        )

        self.assertEqual(
            task.description,
            "Prepare room for guest",
        )
        self.assertEqual(task.due_date, due_date)
        self.assertEqual(task.priority, Task.Priority.HIGH)

    # بررسی ثبت زمان تکمیل و تغییر وضعیت وظیفه
    def test_complete_task_sets_status_and_completed_at(self):
        task = Task.objects.create(
            title="Complete task",
            created_by=self.manager,
        )

        task.complete_task(actor=self.manager)
        task.refresh_from_db()

        self.assertEqual(task.status, Task.Status.COMPLETED)
        self.assertIsNotNone(task.completed_at)

    # بررسی ایجاد رویداد در تایم‌لاین پس از تکمیل وظیفه
    def test_complete_task_creates_timeline_event(self):
        from hotel_timeline.models import TimelineEvent

        task = Task.objects.create(
            title="Timeline task",
            created_by=self.manager,
        )

        previous_count = TimelineEvent.objects.count()
        task.complete_task(actor=self.manager)

        self.assertEqual(
            TimelineEvent.objects.count(),
            previous_count + 1,
        )
        self.assertTrue(
            TimelineEvent.objects.filter(
                title="Task Completed",
                event_type="TASK",
            ).exists()
        )


class TaskAPITests(TestCase):

    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.reception = User.objects.create_user(
            username="reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        self.housekeeping = User.objects.create_user(
            username="housekeeping",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )
        self.maintenance = User.objects.create_user(
            username="maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )
        self.inventory = User.objects.create_user(
            username="inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.manager_task = Task.objects.create(
            title="Manager task",
            created_by=self.manager,
        )
        self.reception_task = Task.objects.create(
            title="Reception task",
            created_by=self.reception,
            assigned_to=self.housekeeping,
        )
        self.housekeeping_task = Task.objects.create(
            title="Housekeeping task",
            created_by=self.manager,
            assigned_to=self.housekeeping,
        )
        self.maintenance_task = Task.objects.create(
            title="Maintenance task",
            created_by=self.manager,
            assigned_to=self.maintenance,
        )

        self.list_url = reverse("task-list")
        self.manager_task_url = reverse(
            "task-detail",
            kwargs={"pk": self.manager_task.pk},
        )
        self.reception_task_url = reverse(
            "task-detail",
            kwargs={"pk": self.reception_task.pk},
        )
        self.housekeeping_task_url = reverse(
            "task-detail",
            kwargs={"pk": self.housekeeping_task.pk},
        )
        self.maintenance_task_url = reverse(
            "task-detail",
            kwargs={"pk": self.maintenance_task.pk},
        )

    # بررسی جلوگیری از مشاهده وظایف توسط کاربر ناشناس
    def test_anonymous_user_cannot_list_tasks(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی امکان مشاهده تمام وظایف توسط مدیر
    def test_manager_can_list_all_tasks(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 4)

    # بررسی محدود بودن فهرست پذیرش به وظایفی که خودش ایجاد کرده
    def test_reception_sees_only_tasks_created_by_self(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        task_ids = {item["id"] for item in response.data}
        self.assertEqual(task_ids, {self.reception_task.id})

    # بررسی محدود بودن فهرست خانه‌داری به وظایف تخصیص‌یافته به خودش
    def test_housekeeping_sees_only_assigned_tasks(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        task_ids = {item["id"] for item in response.data}
        self.assertEqual(
            task_ids,
            {
                self.reception_task.id,
                self.housekeeping_task.id,
            },
        )

    # بررسی محدود بودن فهرست تعمیرات به وظایف تخصیص‌یافته به خودش
    def test_maintenance_sees_only_assigned_tasks(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        task_ids = {item["id"] for item in response.data}
        self.assertEqual(task_ids, {self.maintenance_task.id})

    # بررسی محدود بودن فهرست انبار به وظایف تخصیص‌یافته به خودش
    def test_inventory_sees_only_assigned_tasks(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 0)

    # بررسی جلوگیری از مشاهده وظیفه متعلق به کاربر دیگر
    def test_employee_cannot_retrieve_unassigned_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(self.manager_task_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی امکان مشاهده وظیفه تخصیص‌یافته توسط کارمند مسئول
    def test_assignee_can_retrieve_own_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(self.housekeeping_task_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["id"],
            self.housekeeping_task.id,
        )

    # بررسی امکان ایجاد وظیفه توسط مدیر
    def test_manager_can_create_task(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "title": "New manager task",
                "description": "Test description",
                "priority": Task.Priority.HIGH,
                "status": Task.Status.PENDING,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        task = Task.objects.get(title="New manager task")
        self.assertEqual(task.created_by, self.manager)

    # بررسی امکان ایجاد وظیفه توسط پذیرش
    def test_reception_can_create_task(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            self.list_url,
            {
                "title": "Reception-created task",
                "priority": Task.Priority.MEDIUM,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        task = Task.objects.get(title="Reception-created task")
        self.assertEqual(task.created_by, self.reception)

    # بررسی جلوگیری از ایجاد وظیفه توسط کارکنان غیرمدیر و غیرپذیرش
    def test_assigned_employee_cannot_create_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            self.list_url,
            {
                "title": "Unauthorized task",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از ویرایش وظیفه توسط کارمندی که آن را ایجاد نکرده
    def test_employee_cannot_edit_unassigned_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.patch(
            self.manager_task_url,
            {"title": "Changed title"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی امکان شروع وظیفه در وضعیت در انتظار توسط کارمند مسئول
    def test_assignee_can_start_pending_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.patch(
            self.housekeeping_task_url,
            {"status": Task.Status.IN_PROGRESS},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.housekeeping_task.refresh_from_db()
        self.assertEqual(
            self.housekeeping_task.status,
            Task.Status.IN_PROGRESS,
        )

    # بررسی جلوگیری از تغییر عنوان وظیفه توسط کارمند
    def test_assignee_cannot_edit_task_fields(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.patch(
            self.housekeeping_task_url,
            {"title": "Changed title"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از شروع وظیفه‌ای که در وضعیت در انتظار نیست
    def test_assignee_cannot_start_task_twice(self):
        self.housekeeping_task.status = Task.Status.IN_PROGRESS
        self.housekeeping_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.patch(
            self.housekeeping_task_url,
            {"status": Task.Status.IN_PROGRESS},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان تکمیل وظیفه در حال انجام توسط کارمند مسئول
    def test_assignee_can_complete_in_progress_task(self):
        self.housekeeping_task.status = Task.Status.IN_PROGRESS
        self.housekeeping_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.patch(
            self.housekeeping_task_url,
            {"status": Task.Status.COMPLETED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.housekeeping_task.refresh_from_db()
        self.assertEqual(
            self.housekeeping_task.status,
            Task.Status.COMPLETED,
        )
        self.assertIsNotNone(self.housekeeping_task.completed_at)

    # بررسی جلوگیری از تکمیل وظیفه در انتظار بدون شروع آن
    def test_assignee_cannot_complete_pending_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.patch(
            self.housekeeping_task_url,
            {"status": Task.Status.COMPLETED},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از ویرایش وظیفه تکمیل‌شده
    def test_completed_task_cannot_be_edited(self):
        self.manager_task.status = Task.Status.COMPLETED
        self.manager_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.manager_task_url,
            {"title": "Edited completed task"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان حذف وظیفه تکمیل‌نشده توسط مدیر
    def test_manager_can_delete_incomplete_task(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.manager_task_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(
            Task.objects.filter(pk=self.manager_task.pk).exists()
        )

    # بررسی جلوگیری از حذف وظیفه توسط کارمند غیرمدیر
    def test_employee_cannot_delete_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.delete(self.housekeeping_task_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از حذف وظیفه تکمیل‌شده توسط مدیر
    def test_manager_cannot_delete_completed_task(self):
        self.manager_task.status = Task.Status.COMPLETED
        self.manager_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.manager_task_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
            Task.objects.filter(pk=self.manager_task.pk).exists()
        )

    # بررسی امکان تکمیل وظیفه در حال انجام از طریق مسیر اختصاصی
    def test_assignee_can_complete_using_action(self):
        self.housekeeping_task.status = Task.Status.IN_PROGRESS
        self.housekeeping_task.save(update_fields=["status"])

        complete_url = reverse(
            "task-complete",
            kwargs={"pk": self.housekeeping_task.pk},
        )
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(complete_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.housekeeping_task.refresh_from_db()
        self.assertEqual(
            self.housekeeping_task.status,
            Task.Status.COMPLETED,
        )
        self.assertIsNotNone(self.housekeeping_task.completed_at)

    # بررسی جلوگیری از تکمیل وظیفه در انتظار از طریق مسیر اختصاصی
    def test_cannot_complete_pending_task_using_action(self):
        complete_url = reverse(
            "task-complete",
            kwargs={"pk": self.housekeeping_task.pk},
        )
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(complete_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از تکمیل وظیفه متعلق به کارمند دیگر
    def test_employee_cannot_complete_another_users_task(self):
        complete_url = reverse(
            "task-complete",
            kwargs={"pk": self.maintenance_task.pk},
        )
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(complete_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # بررسی نمایش نام مسئول وظیفه در خروجی API
    def test_serializer_returns_assignee_name(self):
        self.housekeeping.first_name = "Sara"
        self.housekeeping.last_name = "Ahmadi"
        self.housekeeping.save(
            update_fields=["first_name", "last_name"]
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.housekeeping_task_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["assigned_to_name"],
            "Sara Ahmadi",
        )

    # بررسی استفاده از نام کاربری وقتی نام کامل مسئول خالی است
    def test_serializer_falls_back_to_username(self):
        self.housekeeping.first_name = ""
        self.housekeeping.last_name = ""
        self.housekeeping.save(
            update_fields=["first_name", "last_name"]
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.housekeeping_task_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["assigned_to_name"],
            self.housekeeping.username,
        )