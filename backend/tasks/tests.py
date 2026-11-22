from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from threading import Barrier
from unittest.mock import patch

from django.db import close_old_connections, connections
from django.test import TestCase, TransactionTestCase, skipUnlessDBFeature
from django.urls import reverse
from django.utils import timezone

from rest_framework import status
from rest_framework.test import APIClient

from tasks.models import Task
from users.models import User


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

        self.assertEqual(task.description, "Prepare room for guest")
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

    # بررسی حفظ وظیفه پس از حذف کاربر مسئول آن
    def test_task_is_preserved_when_assignee_is_deleted(self):
        assignee = User.objects.create_user(
            username="task_assignee",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )

        task = Task.objects.create(
            title="Preserved task",
            created_by=self.manager,
            assigned_to=assignee,
        )

        task_id = task.pk
        assignee.delete()

        task.refresh_from_db()

        self.assertTrue(
            Task.objects.filter(pk=task_id).exists()
        )
        self.assertIsNone(task.assigned_to_id)
        self.assertEqual(task.title, "Preserved task")

    # بررسی حفظ وظیفه پس از حذف کاربری که آن را ایجاد کرده است
    def test_task_is_preserved_when_creator_is_deleted(self):
        task = Task.objects.create(
            title="Creator deleted task",
            created_by=self.manager,
        )

        task_id = task.pk
        self.manager.delete()

        task.refresh_from_db()

        self.assertTrue(
            Task.objects.filter(pk=task_id).exists()
        )
        self.assertIsNone(task.created_by_id)
        self.assertEqual(task.title, "Creator deleted task")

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

        # بررسی جلوگیری از دسترسی کاربر دارای نقش غیرمجاز به وظایف
    def test_user_with_invalid_role_cannot_list_tasks(self):
        invalid_user = User.objects.create_user(
            username="invalid_user",
            password="TestPass123!",
            role="INVALID",
        )

        self.client.force_authenticate(user=invalid_user)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان مشاهده تمام وظایف توسط مدیر
    def test_manager_can_list_all_tasks(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 4)

    # بررسی امکان مشاهده تمام وظایف ایجادشده توسط پذیرش، مستقل از نوع ارتباط آن‌ها
    def test_reception_sees_all_created_tasks(self):
        from guests.models import Guest
        from reviews.models import Review
        from rooms.models import Room
        from assets.models import Asset
        from users.models import MaintenanceSkill

        room = Room.objects.create(
            number="902",
            floor=9,
            room_type="SINGLE",
            capacity=1,
            price_per_night=1000,
        )

        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09120000000",
        )

        review = Review.objects.create(
            guest=guest,
            room=room,
            rating=Review.Rating.FIVE,
            comment="Maintenance issue",
        )

        asset = Asset.objects.create(
            code="ASSET-RECEPTION-001",
            name="Room Television",
            asset_type=Asset.AssetType.TV,
        )

        skill = MaintenanceSkill.objects.create(
            name="Reception Test Skill",
            description="Test maintenance skill",
        )

        valid_task = Task.objects.create(
            title="Valid review task",
            created_by=self.reception,
            assigned_to=self.maintenance,
            review=review,
            asset=asset,
            skill=skill,
        )

        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        task_ids = {item["id"] for item in response.data}

        self.assertEqual(
            task_ids,
            {self.reception_task.id, valid_task.id},
        )

    # بررسی جلوگیری از تغییر وضعیت و تکمیل وظیفه قابل مشاهده توسط پذیرش
    def test_reception_cannot_update_or_complete_visible_task(self):
        from guests.models import Guest
        from reviews.models import Review
        from rooms.models import Room
        from assets.models import Asset
        from users.models import MaintenanceSkill

        room = Room.objects.create(
            number="903",
            floor=9,
            room_type="SINGLE",
            capacity=1,
            price_per_night=1000,
        )

        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09120000001",
        )

        review = Review.objects.create(
            guest=guest,
            room=room,
            rating=Review.Rating.FIVE,
            comment="Maintenance issue",
        )

        asset = Asset.objects.create(
            code="ASSET-RECEPTION-002",
            name="Room Television",
            asset_type=Asset.AssetType.TV,
        )

        skill = MaintenanceSkill.objects.create(
            name="Reception Test Skill 2",
            description="Test maintenance skill",
        )

        task = Task.objects.create(
            title="Visible review task",
            created_by=self.reception,
            assigned_to=self.maintenance,
            review=review,
            asset=asset,
            skill=skill,
            status=Task.Status.PENDING,
        )

        self.client.force_authenticate(user=self.reception)

        # پذیرش نباید بتواند وضعیت وظیفه را تغییر دهد.
        response = self.client.patch(
            reverse("task-detail", kwargs={"pk": task.pk}),
            {"status": Task.Status.IN_PROGRESS},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        task.refresh_from_db()
        self.assertEqual(task.status, Task.Status.PENDING)

        # شبیه‌سازی وظیفه‌ای که قبلاً توسط مسئول آن شروع شده است.
        task.status = Task.Status.IN_PROGRESS
        task.save(update_fields=["status"])

        # پذیرش نباید بتواند وظیفه را تکمیل کند.
        response = self.client.post(
            reverse("task-complete", kwargs={"pk": task.pk})
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        task.refresh_from_db()
        self.assertEqual(task.status, Task.Status.IN_PROGRESS)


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
        self.assertEqual(response.data["id"], self.housekeeping_task.id)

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
    def test_reception_cannot_create_task(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            self.list_url,
            {
                "title": "Reception-created task",
                "priority": Task.Priority.MEDIUM,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertFalse(
            Task.objects.filter(
                title="Reception-created task"
            ).exists()
        )
    # بررسی جلوگیری از ایجاد وظیفه توسط کارکنان غیرمدیر و غیرپذیرش
    def test_assigned_employee_cannot_create_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.post(
            self.list_url,
            {"title": "Unauthorized task"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از ویرایش وظیفه توسط کارمندی که به آن دسترسی ندارد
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

    # بررسی جلوگیری از شروع دوباره وظیفه در حال انجام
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

    # بررسی جلوگیری از حذف وظیفه تکمیل‌نشده توسط مدیر و حفظ سابقه آن
    def test_manager_cannot_delete_incomplete_task(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.manager_task_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )
        self.assertTrue(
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
        self.assertTrue(
            Task.objects.filter(pk=self.housekeeping_task.pk).exists()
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

    # بررسی اینکه کارمند پذیرش نتواند وضعیت وظیفه را تغییر دهد
    def test_reception_cannot_update_task_status(self):
        task = Task.objects.create(
            title="Test Task",
            assigned_to=self.reception,
            created_by=self.reception,
            status=Task.Status.PENDING,
        )

        self.client.force_authenticate(user=self.reception)

        response = self.client.patch(
            reverse("task-detail", kwargs={"pk": task.pk}),
            {"status": Task.Status.IN_PROGRESS},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        task.refresh_from_db()
        self.assertEqual(task.status, Task.Status.PENDING)

    # بررسی اینکه کارمند پذیرش نتواند وظیفه‌ای را تکمیل کند
    def test_reception_cannot_complete_task(self):
        task = Task.objects.create(
            title="Test Task",
            assigned_to=self.reception,
            created_by=self.reception,
            status=Task.Status.IN_PROGRESS,
        )

        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            reverse("task-complete", kwargs={"pk": task.pk})
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        task.refresh_from_db()
        self.assertEqual(task.status, Task.Status.IN_PROGRESS)

    # بررسی امکان لغو وظیفه در انتظار توسط مدیر
    def test_manager_can_cancel_pending_task(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.manager_task_url,
            {"status": Task.Status.CANCELLED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.manager_task.refresh_from_db()
        self.assertEqual(
            self.manager_task.status,
            Task.Status.CANCELLED,
        )

    # بررسی امکان لغو وظیفه در حال انجام توسط مدیر
    def test_manager_can_cancel_in_progress_task(self):
        self.housekeeping_task.status = Task.Status.IN_PROGRESS
        self.housekeeping_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.housekeeping_task_url,
            {"status": Task.Status.CANCELLED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.housekeeping_task.refresh_from_db()
        self.assertEqual(
            self.housekeeping_task.status,
            Task.Status.CANCELLED,
        )

    # بررسی جلوگیری از لغو وظیفه توسط کارمند عادی
    def test_employee_cannot_cancel_task(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.patch(
            self.housekeeping_task_url,
            {"status": Task.Status.CANCELLED},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.housekeeping_task.refresh_from_db()
        self.assertEqual(
            self.housekeeping_task.status,
            Task.Status.PENDING,
        )

    # بررسی جلوگیری از تکمیل مستقیم وظیفه در انتظار توسط مدیر
    def test_manager_cannot_complete_pending_task_directly(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.manager_task_url,
            {"status": Task.Status.COMPLETED},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.manager_task.refresh_from_db()
        self.assertEqual(
            self.manager_task.status,
            Task.Status.PENDING,
        )

    # بررسی امکان تکمیل وظیفه در حال انجام توسط مدیر
    def test_manager_can_complete_in_progress_task(self):
        self.manager_task.status = Task.Status.IN_PROGRESS
        self.manager_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.manager_task_url,
            {"status": Task.Status.COMPLETED},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.manager_task.refresh_from_db()
        self.assertEqual(
            self.manager_task.status,
            Task.Status.COMPLETED,
        )
        self.assertIsNotNone(self.manager_task.completed_at)

    # بررسی جلوگیری از ویرایش وظیفه لغوشده
    def test_cancelled_task_cannot_be_edited(self):
        self.manager_task.status = Task.Status.CANCELLED
        self.manager_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.manager_task_url,
            {"title": "Edited cancelled task"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.manager_task.refresh_from_db()
        self.assertEqual(self.manager_task.title, "Manager task")

        # بررسی امکان ویرایش اطلاعات و تخصیص وظیفه توسط مدیر
    def test_manager_can_update_task_details_and_assignee(self):
        new_assignee = User.objects.create_user(
            username="new_assignee",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.manager_task_url,
            {
                "title": "Updated task",
                "description": "Updated description",
                "priority": Task.Priority.URGENT,
                "assigned_to": new_assignee.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.manager_task.refresh_from_db()

        self.assertEqual(self.manager_task.title, "Updated task")
        self.assertEqual(
            self.manager_task.description,
            "Updated description",
        )
        self.assertEqual(
            self.manager_task.priority,
            Task.Priority.URGENT,
        )
        self.assertEqual(
            self.manager_task.assigned_to,
            new_assignee,
        )

        # بررسی ذخیره هم‌زمان تغییر اطلاعات و تکمیل وظیفه توسط مدیر
    def test_manager_can_update_details_while_completing_task(self):
        self.manager_task.status = Task.Status.IN_PROGRESS
        self.manager_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.manager_task_url,
            {
                "title": "Updated and completed task",
                "description": "Task completed successfully",
                "status": Task.Status.COMPLETED,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.manager_task.refresh_from_db()

        self.assertEqual(
            self.manager_task.title,
            "Updated and completed task",
        )
        self.assertEqual(
            self.manager_task.description,
            "Task completed successfully",
        )
        self.assertEqual(
            self.manager_task.status,
            Task.Status.COMPLETED,
        )
        self.assertIsNotNone(self.manager_task.completed_at)

        # بررسی جلوگیری از ثبت رویداد تکراری هنگام تکمیل دوباره وظیفه
    def test_completing_task_twice_does_not_create_duplicate_timeline(self):
        from hotel_timeline.models import TimelineEvent

        self.housekeeping_task.status = Task.Status.IN_PROGRESS
        self.housekeeping_task.save(update_fields=["status"])

        complete_url = reverse(
            "task-complete",
            kwargs={"pk": self.housekeeping_task.pk},
        )

        self.client.force_authenticate(user=self.housekeeping)

        first_response = self.client.post(complete_url)

        self.assertEqual(
            first_response.status_code,
            status.HTTP_200_OK,
        )

        previous_count = TimelineEvent.objects.filter(
            title="Task Completed",
            event_type="TASK",
        ).count()

        second_response = self.client.post(complete_url)

        self.assertEqual(
            second_response.status_code,
            status.HTTP_200_OK,
        )

        self.assertEqual(
            TimelineEvent.objects.filter(
                title="Task Completed",
                event_type="TASK",
            ).count(),
            previous_count,
        )

        # بررسی امکان تکمیل وظیفه در حال انجام توسط مدیر از مسیر اختصاصی
    def test_manager_can_complete_task_using_action(self):
        self.manager_task.status = Task.Status.IN_PROGRESS
        self.manager_task.save(update_fields=["status"])

        complete_url = reverse(
            "task-complete",
            kwargs={"pk": self.manager_task.pk},
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(complete_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.manager_task.refresh_from_db()

        self.assertEqual(
            self.manager_task.status,
            Task.Status.COMPLETED,
        )
        self.assertIsNotNone(self.manager_task.completed_at)

        # بررسی بازگرداندن مقدار None برای نام مسئول وظیفه تخصیص‌نیافته
    def test_serializer_returns_none_for_unassigned_task(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.manager_task_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data["assigned_to_name"])


    # بررسی بازگرداندن نام دارایی مرتبط با وظیفه
    def test_serializer_returns_asset_name(self):
        from assets.models import Asset

        asset = Asset.objects.create(
            code="ASSET-TEST-001",
            name="Room Television",
            asset_type=Asset.AssetType.TV,
        )

        self.manager_task.asset = asset
        self.manager_task.save(update_fields=["asset"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.manager_task_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["asset_name"], "Room Television")

        # بررسی غیرقابل‌تغییر بودن فیلدهای محاسبه‌شده در Serializer
    def test_computed_serializer_fields_are_read_only(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.manager_task_url,
            {
                "title": "Updated task",
                "room_number": "999",
                "asset_name": "Fake asset",
                "skill_name": "Fake skill",
                "assigned_to_name": "Fake employee",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.manager_task.refresh_from_db()

        self.assertEqual(self.manager_task.title, "Updated task")
        self.assertIsNone(response.data["room_number"])
        self.assertIsNone(response.data["asset_name"])
        self.assertIsNone(response.data["skill_name"])
        self.assertIsNone(response.data["assigned_to_name"])

        # بررسی مرتب‌سازی وظایف بر اساس تاریخ ایجاد و شناسه
    def test_manager_sees_tasks_ordered_by_created_at_and_id(self):
        now = timezone.now()

        Task.objects.filter(pk=self.manager_task.pk).update(
            created_at=now - timedelta(days=4)
        )
        Task.objects.filter(pk=self.reception_task.pk).update(
            created_at=now - timedelta(days=3)
        )
        Task.objects.filter(pk=self.housekeeping_task.pk).update(
            created_at=now - timedelta(days=2)
        )
        Task.objects.filter(pk=self.maintenance_task.pk).update(
            created_at=now - timedelta(days=1)
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.assertEqual(
            [item["id"] for item in response.data],
            [
                self.maintenance_task.id,
                self.housekeeping_task.id,
                self.reception_task.id,
                self.manager_task.id,
            ],
        )

    # بررسی بازگرداندن شماره اتاق مرتبط با Review وظیفه
    def test_serializer_returns_room_number(self):
        from guests.models import Guest
        from reviews.models import Review
        from rooms.models import Room

        room = Room.objects.create(
            number="901",
            floor=9,
            room_type="SINGLE",
            capacity=1,
            price_per_night=1000,
        )

        guest = Guest.objects.create(
            first_name="Test",
            last_name="Guest",
            phone="09120000000",
        )

        review = Review.objects.create(
            guest=guest,
            room=room,
            rating=Review.Rating.FIVE,
            comment="Good room",
        )

        self.manager_task.review = review
        self.manager_task.save(update_fields=["review"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.manager_task_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["room_number"], room.number)

    # بررسی بازگرداندن نام مهارت نگهداری مرتبط با وظیفه
    def test_serializer_returns_skill_name(self):
        from users.models import MaintenanceSkill

        skill = MaintenanceSkill.objects.create(
            name="Electrical Repair",
            description="Electrical maintenance tasks",
        )

        self.manager_task.skill = skill
        self.manager_task.save(update_fields=["skill"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.manager_task_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["skill_name"],
            "Electrical Repair",
        )

    def test_manager_cannot_manually_change_completed_at(self):
        from django.utils import timezone

        self.client.force_authenticate(user=self.manager)

        attempted_completed_at = timezone.now().isoformat()

        response = self.client.patch(
            self.manager_task_url,
            {"completed_at": attempted_completed_at},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.manager_task.refresh_from_db()

        self.assertIsNone(self.manager_task.completed_at)

        # بررسی بازگشت تمام تغییرات وظیفه در صورت شکست ثبت رویداد تایم‌لاین
    @patch(
        "tasks.models.create_timeline_event",
        side_effect=RuntimeError("Timeline error"),
    )
    def test_task_update_rolls_back_if_timeline_creation_fails(
        self,
        mock_timeline,
    ):
        self.manager_task.status = Task.Status.IN_PROGRESS
        self.manager_task.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        self.client.raise_request_exception = False

        response = self.client.patch(
            self.manager_task_url,
            {
                "title": "Updated task",
                "status": Task.Status.COMPLETED,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

        self.manager_task.refresh_from_db()

        self.assertEqual(
            self.manager_task.title,
            "Manager task",
        )
        self.assertEqual(
            self.manager_task.status,
            Task.Status.IN_PROGRESS,
        )
        self.assertIsNone(self.manager_task.completed_at)

    # بررسی بازگشت وضعیت وظیفه در صورت شکست تایم‌لاین در مسیر تکمیل اختصاصی
    @patch(
        "tasks.models.create_timeline_event",
        side_effect=RuntimeError("Timeline error"),
    )
    def test_complete_action_rolls_back_if_timeline_creation_fails(
        self,
        mock_timeline,
    ):
        self.housekeeping_task.status = Task.Status.IN_PROGRESS
        self.housekeeping_task.save(update_fields=["status"])

        complete_url = reverse(
            "task-complete",
            kwargs={"pk": self.housekeeping_task.pk},
        )

        self.client.force_authenticate(user=self.housekeeping)
        self.client.raise_request_exception = False

        response = self.client.post(complete_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

        self.housekeeping_task.refresh_from_db()

        self.assertEqual(
            self.housekeeping_task.status,
            Task.Status.IN_PROGRESS,
        )
        self.assertIsNone(self.housekeeping_task.completed_at)

        # بررسی مشاهده وظیفه ایجادشده توسط پذیرش بدون ارتباط با Review، Asset یا Skill
    def test_reception_sees_created_task_without_related_objects(self):
        task = Task.objects.create(
            title="Independent reception task",
            created_by=self.reception,
            assigned_to=self.housekeeping,
        )

        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        task_ids = {item["id"] for item in response.data}

        self.assertIn(task.id, task_ids)

        # وظایف ایجادشده توسط سایر کاربران نباید برای پذیرش نمایش داده شوند.
        self.assertNotIn(self.manager_task.id, task_ids)
        self.assertNotIn(self.housekeeping_task.id, task_ids)

class TaskCompletionConcurrencyTests(TransactionTestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="task_concurrency_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.task = Task.objects.create(
            title="Concurrent completion task",
            created_by=self.manager,
            status=Task.Status.IN_PROGRESS,
        )

        self.complete_url = reverse(
            "task-complete",
            kwargs={"pk": self.task.pk},
        )

    def concurrent_complete_request(self, barrier):
        # استفاده از اتصال مستقل دیتابیس برای هر درخواست هم‌زمان
        close_old_connections()

        try:
            with connections["default"].cursor() as cursor:
                cursor.execute("SET lock_timeout = '8s'")

            client = APIClient()
            manager = User.objects.get(pk=self.manager.pk)
            client.force_authenticate(user=manager)

            # شروع هم‌زمان دو درخواست تکمیل وظیفه
            barrier.wait(timeout=15)

            response = client.post(self.complete_url)

            return response.status_code

        finally:
            close_old_connections()

    @skipUnlessDBFeature("has_select_for_update")
    def test_concurrent_completion_creates_only_one_timeline_event(self):
        from hotel_timeline.models import TimelineEvent

        previous_count = TimelineEvent.objects.filter(
            title="Task Completed",
            event_type="TASK",
        ).count()

        barrier = Barrier(2)

        with ThreadPoolExecutor(max_workers=2) as executor:
            first_future = executor.submit(
                self.concurrent_complete_request,
                barrier,
            )
            second_future = executor.submit(
                self.concurrent_complete_request,
                barrier,
            )

            first_status = first_future.result(timeout=20)
            second_status = second_future.result(timeout=20)

        # هر دو درخواست باید پاسخ موفق دریافت کنند
        self.assertEqual(first_status, status.HTTP_200_OK)
        self.assertEqual(second_status, status.HTTP_200_OK)

        self.task.refresh_from_db()

        # وظیفه باید فقط یک بار تکمیل شده باشد
        self.assertEqual(
            self.task.status,
            Task.Status.COMPLETED,
        )
        self.assertIsNotNone(self.task.completed_at)

        # فقط یک رویداد جدید باید در Timeline ثبت شده باشد
        self.assertEqual(
            TimelineEvent.objects.filter(
                title="Task Completed",
                event_type="TASK",
            ).count(),
            previous_count + 1,
        )