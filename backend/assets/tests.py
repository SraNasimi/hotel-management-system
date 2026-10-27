from datetime import timedelta
from decimal import Decimal

from django.test import TestCase
from django.urls import reverse
from django.utils import timezone
from rest_framework.test import APIClient

from assets.models import (
    Asset,
    AssetHistory,
    PreventiveMaintenancePlan,
    PreventiveMaintenanceRecord,
)
from expenses.models import Expense
from maintenance.models import MaintenanceTicket
from notifications.models import Notification
from rooms.models import Room
from users.models import User, MaintenanceSkill


class AssetModelTests(TestCase):
    def setUp(self):
        self.room = Room.objects.create(
            number="101",
            floor=1,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=100,
        )
        self.skill = MaintenanceSkill.objects.create(name="Electrical")
        self.manager = User.objects.create_user(
            username="asset_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.asset = Asset.objects.create(
            code="AC-101",
            name="Air Conditioner",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.room,
            maintenance_skill=self.skill,
        )

    # بررسی نمایش خوانای دارایی
    def test_asset_string_representation(self):
        self.assertEqual(str(self.asset), "AC-101 - Air Conditioner")

    # بررسی مقادیر پیش‌فرض دارایی
    def test_asset_default_values(self):
        self.assertEqual(self.asset.status, Asset.Status.ACTIVE)
        self.assertEqual(self.asset.purchase_price, 0)
        self.assertEqual(self.asset.location, "")
        self.assertEqual(self.asset.description, "")

    # بررسی یکتابودن کد دارایی
    def test_asset_code_must_be_unique(self):
        from django.db import IntegrityError, transaction

        with self.assertRaises(IntegrityError):
            with transaction.atomic():
                Asset.objects.create(
                    code="AC-101",
                    name="Another Air Conditioner",
                    asset_type=Asset.AssetType.AIR_CONDITIONER,
                )

    # بررسی امکان ثبت دارایی بدون اتاق
    def test_asset_can_exist_without_room(self):
        asset = Asset.objects.create(
            code="TV-001",
            name="Spare TV",
            asset_type=Asset.AssetType.TV,
        )
        self.assertIsNone(asset.room)

    # بررسی نمایش پیش‌فرض تاریخچه دارایی
    def test_asset_history_string_representation(self):
        history = AssetHistory.objects.create(
            asset=self.asset,
            action="CREATED",
            to_room=self.room,
            performed_by=self.manager,
        )
        self.assertEqual(
            str(history),
            f"AssetHistory object ({history.pk})",
        )

    # بررسی ترتیب برنامه‌های سرویس دوره‌ای
    def test_preventive_plan_ordering(self):
        later = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Later service",
            interval_days=30,
            next_due_date=timezone.localdate() + timedelta(days=30),
        )
        earlier = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Earlier service",
            interval_days=7,
            next_due_date=timezone.localdate() + timedelta(days=7),
        )

        plans = list(PreventiveMaintenancePlan.objects.all())
        self.assertEqual(plans, [earlier, later])

    # بررسی نمایش برنامه سرویس دوره‌ای
    def test_preventive_plan_string_representation(self):
        plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Monthly AC service",
            interval_days=30,
            next_due_date=timezone.localdate() + timedelta(days=30),
        )
        self.assertEqual(
            str(plan),
            "AC-101 - Monthly AC service",
        )

    # بررسی نمایش سابقه سرویس
    def test_preventive_record_string_representation(self):
        record = PreventiveMaintenanceRecord.objects.create(
            asset=self.asset,
            serviced_on=timezone.localdate(),
            cost=Decimal("125.50"),
        )
        self.assertEqual(
            str(record),
            f"AC-101 - Service on {record.serviced_on}",
        )

    # بررسی حذف دارایی دارای سابقه سرویس ممنوع است
    def test_asset_with_service_record_cannot_be_deleted(self):
        PreventiveMaintenanceRecord.objects.create(
            asset=self.asset,
            serviced_on=timezone.localdate(),
        )
        from django.db.models import ProtectedError

        with self.assertRaises(ProtectedError):
            self.asset.delete()


class AssetAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="manager_api",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.reception = User.objects.create_user(
            username="reception_api",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        self.maintenance = User.objects.create_user(
            username="maintenance_api",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )
        self.housekeeping = User.objects.create_user(
            username="housekeeping_api",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )
        self.inventory = User.objects.create_user(
            username="inventory_api",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.room = Room.objects.create(
            number="201",
            floor=2,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=150,
        )
        self.skill = MaintenanceSkill.objects.create(name="Mechanical")
        self.skill.employees.add(self.maintenance)

        self.asset = Asset.objects.create(
            code="AC-201",
            name="Room AC",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.room,
            maintenance_skill=self.skill,
        )

        self.assets_url = reverse("asset-list")
        self.history_url = reverse("asset-history-list")
        self.plans_url = reverse("preventive-maintenance-plan-list")
        self.records_url = reverse("preventive-maintenance-record-list")

    # بررسی اینکه کاربر ناشناس به دارایی دسترسی ندارد
    def test_anonymous_user_cannot_list_assets(self):
        response = self.client.get(self.assets_url)
        self.assertEqual(response.status_code, 401)

    # بررسی دسترسی مدیر به فهرست دارایی‌ها
    def test_manager_can_list_assets(self):
        self.client.force_authenticate(self.manager)
        response = self.client.get(self.assets_url)
        self.assertEqual(response.status_code, 200)

    # بررسی امکان ساخت دارایی توسط مدیر
    def test_manager_can_create_asset(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            self.assets_url,
            {
                "code": "TV-201",
                "name": "Room TV",
                "asset_type": Asset.AssetType.TV,
                "room": self.room.pk,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertTrue(Asset.objects.filter(code="TV-201").exists())
        self.assertTrue(
            AssetHistory.objects.filter(
                asset__code="TV-201",
                action="CREATED",
                performed_by=self.manager,
            ).exists()
        )

    # بررسی جلوگیری از ثبت کد تکراری
    def test_manager_cannot_create_duplicate_asset_code(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            self.assets_url,
            {
                "code": self.asset.code,
                "name": "Duplicate",
                "asset_type": Asset.AssetType.TV,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    # بررسی دسترسی فقط خواندنی کارمند پذیرش
    def test_reception_can_read_but_not_create_assets(self):
        self.client.force_authenticate(self.reception)

        read_response = self.client.get(self.assets_url)
        create_response = self.client.post(
            self.assets_url,
            {
                "code": "TV-202",
                "name": "New TV",
                "asset_type": Asset.AssetType.TV,
            },
            format="json",
        )

        self.assertEqual(read_response.status_code, 200)
        self.assertEqual(create_response.status_code, 403)

    # بررسی دسترسی فقط خواندنی کارمند تعمیرات
    def test_maintenance_can_read_but_not_update_assets(self):
        self.client.force_authenticate(self.maintenance)

        read_response = self.client.get(self.assets_url)
        update_response = self.client.patch(
            reverse("asset-detail", args=[self.asset.pk]),
            {"name": "Changed name"},
            format="json",
        )

        self.assertEqual(read_response.status_code, 200)
        self.assertEqual(update_response.status_code, 403)

    # بررسی عدم دسترسی کارمند خانه‌داری به دارایی‌ها
    def test_housekeeping_cannot_access_assets(self):
        self.client.force_authenticate(self.housekeeping)
        response = self.client.get(self.assets_url)
        self.assertEqual(response.status_code, 403)

    # بررسی عدم دسترسی کارمند انبار به دارایی‌ها
    def test_inventory_cannot_access_assets(self):
        self.client.force_authenticate(self.inventory)
        response = self.client.get(self.assets_url)
        self.assertEqual(response.status_code, 403)

    # بررسی ثبت تاریخچه هنگام جابه‌جایی دارایی
    def test_moving_asset_creates_history(self):
        new_room = Room.objects.create(
            number="202",
            floor=2,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )
        self.client.force_authenticate(self.manager)

        response = self.client.patch(
            reverse("asset-detail", args=[self.asset.pk]),
            {"room": new_room.pk},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="MOVED",
                from_room=self.room,
                to_room=new_room,
            ).exists()
        )

    # بررسی ثبت تاریخچه هنگام تغییر وضعیت دارایی
    def test_status_change_creates_history(self):
        self.client.force_authenticate(self.manager)

        response = self.client.patch(
            reverse("asset-detail", args=[self.asset.pk]),
            {"status": Asset.Status.DAMAGED},
            format="json",
        )

        self.assertEqual(response.status_code, 200)
        self.assertTrue(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="STATUS_CHANGED",
            ).exists()
        )

    # بررسی جلوگیری از حذف دارایی فعال
    def test_active_asset_cannot_be_deleted(self):
        self.client.force_authenticate(self.manager)
        response = self.client.delete(
            reverse("asset-detail", args=[self.asset.pk])
        )
        self.assertEqual(response.status_code, 403)
        self.assertTrue(Asset.objects.filter(pk=self.asset.pk).exists())

    # بررسی امکان حذف دارایی بازنشسته
    def test_retired_asset_can_be_deleted(self):
        self.asset.status = Asset.Status.RETIRED
        self.asset.save()
        self.client.force_authenticate(self.manager)

        response = self.client.delete(
            reverse("asset-detail", args=[self.asset.pk])
        )

        self.assertEqual(response.status_code, 204)
        self.assertFalse(Asset.objects.filter(pk=self.asset.pk).exists())

    # بررسی مشاهده تاریخچه توسط مدیر
    def test_manager_can_list_asset_history(self):
        self.client.force_authenticate(self.manager)
        response = self.client.get(self.history_url)
        self.assertEqual(response.status_code, 200)

    # بررسی عدم امکان ایجاد تاریخچه از API فقط خواندنی
    def test_asset_history_is_read_only(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            self.history_url,
            {"asset": self.asset.pk, "action": "MANUAL"},
            format="json",
        )
        self.assertEqual(response.status_code, 405)


class PreventiveMaintenanceAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="plan_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.maintenance = User.objects.create_user(
            username="plan_maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )
        self.other_maintenance = User.objects.create_user(
            username="other_maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )
        self.reception = User.objects.create_user(
            username="plan_reception",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        self.room = Room.objects.create(
            number="301",
            floor=3,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )
        self.asset = Asset.objects.create(
            code="AC-301",
            name="Maintenance AC",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.room,
        )
        today = timezone.localdate()

        self.plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Monthly service",
            interval_days=30,
            next_due_date=today + timedelta(days=10),
            assigned_to=self.maintenance,
            created_by=self.manager,
        )

        self.plans_url = reverse("preventive-maintenance-plan-list")
        self.records_url = reverse("preventive-maintenance-record-list")

    # بررسی تعیین مدیر به‌عنوان ایجادکننده برنامه
    def test_manager_can_create_plan(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            self.plans_url,
            {
                "asset": self.asset.pk,
                "title": "Quarterly service",
                "interval_days": 90,
                "next_due_date": (
                    timezone.localdate() + timedelta(days=90)
                ).isoformat(),
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)
        self.assertEqual(
            PreventiveMaintenancePlan.objects.get(
                title="Quarterly service"
            ).created_by,
            self.manager,
        )

    # بررسی رد فاصله سرویس کمتر از یک روز
    def test_plan_rejects_invalid_interval(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            self.plans_url,
            {
                "asset": self.asset.pk,
                "title": "Invalid interval",
                "interval_days": 0,
                "next_due_date": (
                    timezone.localdate() + timedelta(days=10)
                ).isoformat(),
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    # بررسی رد تاریخ سررسید قبل از آخرین سرویس
    def test_plan_rejects_due_date_before_last_service(self):
        self.client.force_authenticate(self.manager)
        today = timezone.localdate()

        response = self.client.post(
            self.plans_url,
            {
                "asset": self.asset.pk,
                "title": "Invalid dates",
                "interval_days": 30,
                "last_service_date": today.isoformat(),
                "next_due_date": (today - timedelta(days=1)).isoformat(),
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    # بررسی جلوگیری از برنامه‌ریزی برای دارایی بازنشسته
    def test_plan_rejects_retired_asset(self):
        self.asset.status = Asset.Status.RETIRED
        self.asset.save()
        self.client.force_authenticate(self.manager)

        response = self.client.post(
            self.plans_url,
            {
                "asset": self.asset.pk,
                "title": "Retired asset service",
                "interval_days": 30,
                "next_due_date": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    # بررسی رد تخصیص برنامه به کارمند غیرتعمیرات
    def test_plan_rejects_non_maintenance_assignee(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            self.plans_url,
            {
                "asset": self.asset.pk,
                "title": "Wrong assignee",
                "interval_days": 30,
                "next_due_date": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
                "assigned_to": self.reception.pk,
            },
            format="json",
        )
        self.assertEqual(response.status_code, 400)

    # بررسی دسترسی کارمند تعمیرات فقط به برنامه‌های تخصیص‌یافته
    def test_maintenance_sees_only_assigned_plans(self):
        other_plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Other employee plan",
            interval_days=14,
            next_due_date=timezone.localdate() + timedelta(days=14),
            assigned_to=self.other_maintenance,
        )

        self.client.force_authenticate(self.maintenance)
        response = self.client.get(self.plans_url)

        self.assertEqual(response.status_code, 200)
        ids = [item["id"] for item in response.data]
        self.assertIn(self.plan.pk, ids)
        self.assertNotIn(other_plan.pk, ids)

    # بررسی ممنوعیت ساخت برنامه توسط کارمند تعمیرات
    def test_maintenance_cannot_create_plan(self):
        self.client.force_authenticate(self.maintenance)
        response = self.client.post(
            self.plans_url,
            {
                "asset": self.asset.pk,
                "title": "Forbidden plan",
                "interval_days": 30,
                "next_due_date": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
            },
            format="json",
        )
        self.assertEqual(response.status_code, 403)

    # بررسی عدم دسترسی پذیرش به برنامه‌های سرویس دوره‌ای
    def test_reception_cannot_access_plans(self):
        self.client.force_authenticate(self.reception)
        response = self.client.get(self.plans_url)
        self.assertEqual(response.status_code, 403)

    # بررسی فهرست برنامه‌های نزدیک به سررسید
    def test_upcoming_plans_endpoint(self):
        self.client.force_authenticate(self.manager)
        response = self.client.get(
            reverse("preventive-maintenance-plan-upcoming")
        )
        self.assertEqual(response.status_code, 200)
        ids = [item["id"] for item in response.data]
        self.assertIn(self.plan.pk, ids)

    # بررسی فهرست برنامه‌های عقب‌افتاده
    def test_overdue_plans_endpoint(self):
        overdue = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Overdue service",
            interval_days=30,
            next_due_date=timezone.localdate() - timedelta(days=1),
            assigned_to=self.maintenance,
        )

        self.client.force_authenticate(self.manager)
        response = self.client.get(
            reverse("preventive-maintenance-plan-overdue")
        )

        self.assertEqual(response.status_code, 200)
        ids = [item["id"] for item in response.data]
        self.assertIn(overdue.pk, ids)
        self.assertNotIn(self.plan.pk, ids)

    # بررسی ثبت سرویس و به‌روزرسانی سررسید برنامه
    def test_record_service_updates_plan_and_creates_expense(self):
        self.client.force_authenticate(self.manager)
        today = timezone.localdate()

        response = self.client.post(
            reverse(
                "preventive-maintenance-plan-record-service",
                args=[self.plan.pk],
            ),
            {
                "description": "Filter replacement",
                "cost": "1250.50",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)

        self.plan.refresh_from_db()
        record = PreventiveMaintenanceRecord.objects.get(plan=self.plan)

        self.assertEqual(record.serviced_on, today)
        self.assertEqual(record.performed_by, self.manager)
        self.assertEqual(record.cost, Decimal("1250.50"))
        self.assertEqual(self.plan.last_service_date, today)
        self.assertEqual(
            self.plan.next_due_date,
            today + timedelta(days=self.plan.interval_days),
        )
        self.assertEqual(self.plan.last_generated_due_date, self.plan.next_due_date)

        self.assertIsNotNone(record.expense)
        self.assertEqual(record.expense.amount, Decimal("1250.50"))
        self.assertEqual(
            record.expense.category,
            Expense.Category.MAINTENANCE,
        )
        self.assertTrue(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="PREVENTIVE_SERVICE",
            ).exists()
        )

    # بررسی جلوگیری از ثبت سرویس برای برنامه غیرفعال
    def test_inactive_plan_cannot_record_service(self):
        self.plan.is_active = False
        self.plan.save()
        self.client.force_authenticate(self.manager)

        response = self.client.post(
            reverse(
                "preventive-maintenance-plan-record-service",
                args=[self.plan.pk],
            ),
            {"description": "Service", "cost": "100"},
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(
            PreventiveMaintenanceRecord.objects.filter(
                plan=self.plan
            ).exists()
        )

    # بررسی رد هزینه منفی در سریالایزر سابقه سرویس
    def test_record_serializer_rejects_negative_cost(self):
        from assets.serializers import PreventiveMaintenanceRecordSerializer

        serializer = PreventiveMaintenanceRecordSerializer(
            data={
                "plan": self.plan.pk,
                "asset": self.asset.pk,
                "serviced_on": timezone.localdate().isoformat(),
                "cost": "-1",
            }
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("cost", serializer.errors)

    # بررسی رد سابقه سرویس با دارایی ناسازگار با برنامه
    def test_record_serializer_rejects_mismatched_plan_asset(self):
        from assets.serializers import PreventiveMaintenanceRecordSerializer

        other_asset = Asset.objects.create(
            code="TV-301",
            name="Different asset",
            asset_type=Asset.AssetType.TV,
        )

        serializer = PreventiveMaintenanceRecordSerializer(
            data={
                "plan": self.plan.pk,
                "asset": other_asset.pk,
                "serviced_on": timezone.localdate().isoformat(),
                "cost": "100",
            }
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("asset", serializer.errors)

    # بررسی دسترسی فقط خواندنی کارمند تعمیرات به سوابق سرویس
    def test_maintenance_can_read_records_but_not_create(self):
        self.client.force_authenticate(self.maintenance)

        read_response = self.client.get(self.records_url)
        create_response = self.client.post(
            self.records_url,
            {
                "asset": self.asset.pk,
                "serviced_on": timezone.localdate().isoformat(),
            },
            format="json",
        )

        self.assertEqual(read_response.status_code, 200)
        self.assertEqual(create_response.status_code, 403)

    # بررسی عدم دسترسی پذیرش به سوابق سرویس
    def test_reception_cannot_access_records(self):
        self.client.force_authenticate(self.reception)
        response = self.client.get(self.records_url)
        self.assertEqual(response.status_code, 403)
