from concurrent.futures import ThreadPoolExecutor
from datetime import timedelta
from decimal import Decimal
from threading import Barrier
from unittest.mock import patch

from django.db import close_old_connections
from django.test import (
    TestCase,
    TransactionTestCase,
    skipUnlessDBFeature,
)
from django.urls import reverse
from django.utils import timezone

from rest_framework import status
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

    # بررسی نمایش خوانای تاریخچه دارایی
    def test_asset_history_string_representation(self):
        history = AssetHistory.objects.create(
            asset=self.asset,
            action="CREATED",
            to_room=self.room,
            performed_by=self.manager,
        )

        self.assertEqual(
            str(history),
            "AC-101 - CREATED",
        )

        # بررسی حفظ تاریخچه و snapshot پس از حذف دارایی
    def test_asset_history_survives_asset_deletion(self):
        history = AssetHistory.objects.create(
            asset=self.asset,
            action="CREATED",
            to_room=self.room,
            performed_by=self.manager,
        )

        self.asset.status = Asset.Status.RETIRED
        self.asset.save()
        self.asset.delete()

        history.refresh_from_db()

        self.assertIsNone(history.asset)
        self.assertEqual(history.asset_code_snapshot, "AC-101")
        self.assertEqual(history.asset_name_snapshot, "Air Conditioner")
        self.assertEqual(str(history), "AC-101 - CREATED")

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

    # بررسی رد تاریخ آخرین سرویس در آینده در سطح مدل
    def test_preventive_plan_rejects_future_last_service_date(self):
        from django.core.exceptions import ValidationError

        plan = PreventiveMaintenancePlan(
            asset=self.asset,
            title="Future service date",
            interval_days=30,
            last_service_date=timezone.localdate() + timedelta(days=1),
            next_due_date=timezone.localdate() + timedelta(days=30),
        )

        with self.assertRaises(ValidationError):
            plan.full_clean()

    # بررسی پذیرش تاریخ امروز برای آخرین سرویس در سطح مدل
    def test_preventive_plan_accepts_today_as_last_service_date(self):
        plan = PreventiveMaintenancePlan(
            asset=self.asset,
            title="Today's service date",
            interval_days=30,
            last_service_date=timezone.localdate(),
            next_due_date=timezone.localdate() + timedelta(days=30),
        )

        plan.full_clean()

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

    # بررسی رد تاریخ سرویس در آینده در سطح مدل
    def test_preventive_record_rejects_future_service_date(self):
        from django.core.exceptions import ValidationError

        record = PreventiveMaintenanceRecord(
            asset=self.asset,
            serviced_on=timezone.localdate() + timedelta(days=1),
        )

        with self.assertRaises(ValidationError):
            record.full_clean()

    # بررسی پذیرش تاریخ امروز برای انجام سرویس در سطح مدل
    def test_preventive_record_accepts_today_as_service_date(self):
        record = PreventiveMaintenanceRecord(
            asset=self.asset,
            serviced_on=timezone.localdate(),
        )

        record.full_clean()

    # بررسی جلوگیری از ثبت هزینه منفی در سطح مدل
    def test_preventive_record_rejects_negative_cost(self):
        from django.core.exceptions import ValidationError

        record = PreventiveMaintenanceRecord(
            asset=self.asset,
            serviced_on=timezone.localdate(),
            cost=Decimal("-1.00"),
        )

        with self.assertRaises(ValidationError):
            record.full_clean()

    # بررسی حذف دارایی دارای سابقه سرویس ممنوع است
    def test_asset_with_service_record_cannot_be_deleted(self):
        PreventiveMaintenanceRecord.objects.create(
            asset=self.asset,
            serviced_on=timezone.localdate(),
        )
        from django.db.models import ProtectedError

        with self.assertRaises(ProtectedError):
            self.asset.delete()

    # بررسی حفظ سوابق سرویس پس از حذف برنامه نگهداری پیشگیرانه
    def test_service_record_is_preserved_when_plan_is_deleted(self):
        plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Monthly maintenance",
            interval_days=30,
            next_due_date=timezone.localdate() + timedelta(days=30),
        )

        record = PreventiveMaintenanceRecord.objects.create(
            plan=plan,
            asset=self.asset,
            serviced_on=timezone.localdate(),
        )

        record_id = record.id
        plan.delete()

        record.refresh_from_db()

        self.assertTrue(
            PreventiveMaintenanceRecord.objects.filter(id=record_id).exists()
        )
        self.assertIsNone(record.plan_id)
        self.assertEqual(record.asset_id, self.asset.id)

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

    # بررسی وضعیت قابلیت حذف دارایی در خروجی API
    def test_asset_list_includes_can_delete_field(self):
        self.client.force_authenticate(self.manager)

        # دارایی فعال نباید قابل حذف باشد.
        response = self.client.get(self.assets_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertFalse(response.data[0]["can_delete"])

        # دارایی بازنشسته بدون سوابق نگهداری باید قابل حذف باشد.
        self.asset.status = Asset.Status.RETIRED
        self.asset.save(update_fields=["status"])

        response = self.client.get(self.assets_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertTrue(response.data[0]["can_delete"])

        # وجود برنامه نگهداری باید قابلیت حذف را غیرفعال کند.
        PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Monthly maintenance",
            interval_days=30,
            next_due_date=timezone.localdate() + timedelta(days=30),
        )

        response = self.client.get(self.assets_url)

        self.assertFalse(response.data[0]["can_delete"])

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

        # بررسی بازگشت ساخت دارایی در صورت شکست ثبت تاریخچه
    def test_asset_creation_rolls_back_if_history_creation_fails(self):
        self.client.force_authenticate(self.manager)

        with patch(
            "assets.views.AssetHistory.save",
            side_effect=Exception("History creation failed"),
        ):
            with self.assertRaises(Exception):
                self.client.post(
                    self.assets_url,
                    {
                        "code": "TV-ROLLBACK",
                        "name": "Rollback TV",
                        "asset_type": Asset.AssetType.TV,
                        "room": self.room.pk,
                    },
                    format="json",
                )

        self.assertFalse(
            Asset.objects.filter(code="TV-ROLLBACK").exists()
        )

        self.assertFalse(
            AssetHistory.objects.filter(
                asset__code="TV-ROLLBACK",
                action="CREATED",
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

    # بررسی امکان حذف دارایی بازنشسته و حفظ تاریخچه آن
    def test_retired_asset_can_be_deleted(self):
        history = AssetHistory.objects.create(
            asset=self.asset,
            action="CREATED",
            to_room=self.room,
            performed_by=self.manager,
        )

        self.asset.status = Asset.Status.RETIRED
        self.asset.save()
        self.client.force_authenticate(self.manager)

        response = self.client.delete(
            reverse("asset-detail", args=[self.asset.pk])
        )

        self.assertEqual(response.status_code, 204)
        self.assertFalse(Asset.objects.filter(pk=self.asset.pk).exists())

        history.refresh_from_db()

        self.assertIsNone(history.asset)
        self.assertEqual(history.asset_code_snapshot, "AC-201")
        self.assertEqual(history.asset_name_snapshot, "Room AC")

    # بررسی جلوگیری از حذف دارایی بازنشسته دارای برنامه نگهداری پیشگیرانه
    def test_retired_asset_with_maintenance_plan_cannot_be_deleted(self):
        self.asset.status = Asset.Status.RETIRED
        self.asset.save(update_fields=["status"])

        plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Monthly maintenance",
            interval_days=30,
            next_due_date=timezone.localdate() + timedelta(days=30),
        )

        self.client.force_authenticate(self.manager)

        response = self.client.delete(
            reverse("asset-detail", args=[self.asset.pk])
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Asset.objects.filter(pk=self.asset.pk).exists())
        self.assertTrue(
            PreventiveMaintenancePlan.objects.filter(pk=plan.pk).exists()
        )

    # بررسی جلوگیری از حذف دارایی بازنشسته دارای سابقه سرویس
    def test_retired_asset_with_service_record_cannot_be_deleted(self):
        self.asset.status = Asset.Status.RETIRED
        self.asset.save(update_fields=["status"])

        record = PreventiveMaintenanceRecord.objects.create(
            asset=self.asset,
            serviced_on=timezone.localdate(),
        )

        self.client.force_authenticate(self.manager)

        response = self.client.delete(
            reverse("asset-detail", args=[self.asset.pk])
        )

        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertTrue(Asset.objects.filter(pk=self.asset.pk).exists())
        self.assertTrue(
            PreventiveMaintenanceRecord.objects.filter(pk=record.pk).exists()
        )

    # بررسی به‌روزرسانی وضعیت اتاق پس از حذف دارایی بازنشسته
    def test_deleting_retired_asset_refreshes_room_status(self):
        self.asset.status = Asset.Status.UNDER_MAINTENANCE
        self.asset.save()

        # بازنشسته کردن دارایی برای امکان حذف آن
        self.asset.status = Asset.Status.RETIRED
        self.asset.save()

        self.room.status = Room.RoomStatus.MAINTENANCE
        self.room.save(update_fields=["status"])

        self.client.force_authenticate(self.manager)

        response = self.client.delete(
            reverse("asset-detail", args=[self.asset.pk])
        )

        self.assertEqual(response.status_code, 204)

        self.room.refresh_from_db()
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

        self.assertFalse(
            Asset.objects.filter(pk=self.asset.pk).exists()
        )

    # بررسی مشاهده تاریخچه توسط مدیر
    def test_manager_can_list_asset_history(self):
        self.client.force_authenticate(self.manager)
        response = self.client.get(self.history_url)
        self.assertEqual(response.status_code, 200)

    # بررسی دسترسی فقط خواندنی تعمیرات به تاریخچه دارایی
    def test_maintenance_can_read_but_not_modify_asset_history(self):
        history = AssetHistory.objects.create(
            asset=self.asset,
            action="CREATED",
            to_room=self.room,
            performed_by=self.manager,
        )

        self.client.force_authenticate(self.maintenance)

        read_response = self.client.get(self.history_url)

        detail_response = self.client.get(
            reverse("asset-history-detail", args=[history.pk])
        )

        create_response = self.client.post(
            self.history_url,
            {
                "asset": self.asset.pk,
                "action": "MANUAL",
            },
            format="json",
        )

        update_response = self.client.patch(
            reverse("asset-history-detail", args=[history.pk]),
            {"action": "MANUAL"},
            format="json",
        )

        delete_response = self.client.delete(
            reverse("asset-history-detail", args=[history.pk])
        )

        self.assertEqual(read_response.status_code, 200)
        self.assertEqual(detail_response.status_code, 200)
        self.assertEqual(create_response.status_code, 403)
        self.assertEqual(update_response.status_code, 403)
        self.assertEqual(delete_response.status_code, 403)

    # بررسی عدم امکان ایجاد تاریخچه از API فقط خواندنی
    def test_asset_history_is_read_only(self):
        self.client.force_authenticate(self.manager)
        response = self.client.post(
            self.history_url,
            {"asset": self.asset.pk, "action": "MANUAL"},
            format="json",
        )
        self.assertEqual(response.status_code, 405)

    # بررسی جلوگیری از ثبت تاریخچه دارایی با نام کاربر جعلی
    def test_asset_history_cannot_be_created_through_api(self):
        self.client.force_authenticate(self.manager)

        response = self.client.post(
            self.history_url,
            {
                "asset": self.asset.pk,
                "action": "MANUAL",
                "performed_by": self.reception.pk,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            405,
        )

    # بررسی جلوگیری از جابه‌جایی دارایی دارای تیکت تعمیر باز
    def test_asset_with_open_ticket_cannot_be_moved(self):
        new_room = Room.objects.create(
            number="203",
            floor=2,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

        MaintenanceTicket.objects.create(
            room=self.room,
            asset=self.asset,
            title="AC Repair",
            description="Air conditioner needs repair.",
            reported_by=self.manager,
            status=MaintenanceTicket.Status.OPEN,
        )

        self.client.force_authenticate(self.manager)

        response = self.client.patch(
            reverse("asset-detail", args=[self.asset.pk]),
            {"room": new_room.pk},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.asset.refresh_from_db()
        self.assertEqual(self.asset.room, self.room)

        self.assertFalse(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="MOVED",
            ).exists()
        )

        # بررسی جلوگیری از جابه‌جایی دارایی دارای تیکت تعمیر در حال انجام
    def test_asset_with_in_progress_ticket_cannot_be_moved(self):
        new_room = Room.objects.create(
            number="204",
            floor=2,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

        MaintenanceTicket.objects.create(
            room=self.room,
            asset=self.asset,
            title="AC Repair",
            description="Air conditioner is being repaired.",
            reported_by=self.manager,
            status=MaintenanceTicket.Status.IN_PROGRESS,
        )

        self.client.force_authenticate(self.manager)

        response = self.client.patch(
            reverse("asset-detail", args=[self.asset.pk]),
            {"room": new_room.pk},
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.asset.refresh_from_db()
        self.assertEqual(self.asset.room, self.room)

        self.assertFalse(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="MOVED",
            ).exists()
        )

        # بررسی امکان جابه‌جایی دارایی پس از حل شدن تیکت تعمیر
    def test_asset_with_resolved_ticket_can_be_moved(self):
        new_room = Room.objects.create(
            number="205",
            floor=2,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

        MaintenanceTicket.objects.create(
            room=self.room,
            asset=self.asset,
            title="AC Repair",
            description="Air conditioner repair completed.",
            reported_by=self.manager,
            status=MaintenanceTicket.Status.RESOLVED,
        )

        self.client.force_authenticate(self.manager)

        response = self.client.patch(
            reverse("asset-detail", args=[self.asset.pk]),
            {"room": new_room.pk},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.asset.refresh_from_db()
        self.assertEqual(self.asset.room, new_room)

        self.assertTrue(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="MOVED",
                from_room=self.room,
                to_room=new_room,
            ).exists()
        )

        # بررسی ایجاد خودکار تیکت تعمیر هنگام تغییر وضعیت دارایی
    def test_setting_asset_under_maintenance_creates_ticket(self):
        self.client.force_authenticate(self.manager)

        response = self.client.patch(
            reverse("asset-detail", args=[self.asset.pk]),
            {"status": Asset.Status.UNDER_MAINTENANCE},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        ticket = MaintenanceTicket.objects.get(asset=self.asset)

        self.assertEqual(ticket.room, self.room)
        self.assertEqual(ticket.reported_by, self.manager)
        self.assertEqual(ticket.status, MaintenanceTicket.Status.OPEN)

        # بررسی جلوگیری از ایجاد تیکت تعمیر تکراری برای دارایی دارای تیکت فعال
    def test_setting_asset_under_maintenance_does_not_create_duplicate_ticket(self):
        existing_ticket = MaintenanceTicket.objects.create(
            room=self.room,
            asset=self.asset,
            title="Existing repair",
            description="Repair already in progress.",
            reported_by=self.manager,
            status=MaintenanceTicket.Status.OPEN,
        )

        self.client.force_authenticate(self.manager)

        response = self.client.patch(
            reverse("asset-detail", args=[self.asset.pk]),
            {"status": Asset.Status.UNDER_MAINTENANCE},
            format="json",
        )

        self.assertEqual(response.status_code, 200)

        self.assertEqual(
            MaintenanceTicket.objects.filter(
                asset=self.asset,
                status__in=[
                    MaintenanceTicket.Status.OPEN,
                    MaintenanceTicket.Status.IN_PROGRESS,
                ],
            ).count(),
            1,
        )

        self.assertTrue(
            MaintenanceTicket.objects.filter(
                pk=existing_ticket.pk
            ).exists()
        )

        # بررسی بازگشت تغییر وضعیت دارایی در صورت شکست ایجاد تیکت تعمیر
    def test_asset_status_rolls_back_if_maintenance_ticket_creation_fails(self):
        self.client.force_authenticate(self.manager)

        with patch(
            "assets.views.MaintenanceTicket.save",
            side_effect=Exception("Ticket creation failed"),
        ):
            with self.assertRaises(Exception):
                self.client.patch(
                    reverse("asset-detail", args=[self.asset.pk]),
                    {"status": Asset.Status.UNDER_MAINTENANCE},
                    format="json",
                )

        self.asset.refresh_from_db()

        self.assertEqual(self.asset.status, Asset.Status.ACTIVE)

        self.assertFalse(
            MaintenanceTicket.objects.filter(
                asset=self.asset,
                status__in=[
                    MaintenanceTicket.Status.OPEN,
                    MaintenanceTicket.Status.IN_PROGRESS,
                ],
            ).exists()
        )

        self.assertFalse(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="STATUS_CHANGED",
            ).exists()
        )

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

    # جلوگیری از ایجاد برنامه نگهداری برای دارایی اتاق غیرفعال
    def test_manager_cannot_create_plan_for_asset_in_inactive_room(self):
        self.room.is_active = False
        self.room.save()

        self.client.force_authenticate(self.manager)

        response = self.client.post(
            self.plans_url,
            {
                "asset": self.asset.pk,
                "title": "Inactive room service",
                "interval_days": 30,
                "next_due_date": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(
            PreventiveMaintenancePlan.objects.filter(
                title="Inactive room service"
            ).exists()
        )

    # امکان ثبت سرویس برای برنامه موجود پس از غیرفعال شدن اتاق
    def test_existing_plan_can_record_service_after_room_deactivation(self):
        self.room.is_active = False
        self.room.save()

        self.client.force_authenticate(self.manager)

        response = self.client.post(
            reverse(
                "preventive-maintenance-plan-record-service",
                args=[self.plan.pk],
            ),
            {
                "description": "Service after room deactivation",
                "cost": "500",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)

        record = PreventiveMaintenanceRecord.objects.get(
            plan=self.plan
        )

        self.assertEqual(record.asset, self.asset)
        self.assertEqual(
            record.description,
            "Service after room deactivation",
        )
        self.assertEqual(record.performed_by, self.manager)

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

    # بررسی رد تاریخ آخرین سرویس در آینده در سریالایزر برنامه
    def test_plan_serializer_rejects_future_last_service_date(self):
        from assets.serializers import PreventiveMaintenancePlanSerializer

        serializer = PreventiveMaintenancePlanSerializer(
            data={
                "asset": self.asset.pk,
                "title": "Future last service",
                "interval_days": 30,
                "last_service_date": (
                    timezone.localdate() + timedelta(days=1)
                ).isoformat(),
                "next_due_date": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
            }
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("last_service_date", serializer.errors)

    # بررسی مجاز بودن تاریخ سررسید آینده در سریالایزر برنامه
    def test_plan_serializer_accepts_future_next_due_date(self):
        from assets.serializers import PreventiveMaintenancePlanSerializer

        serializer = PreventiveMaintenancePlanSerializer(
            data={
                "asset": self.asset.pk,
                "title": "Future due date",
                "interval_days": 30,
                "next_due_date": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
            }
        )

        self.assertTrue(serializer.is_valid(), serializer.errors)

    # بررسی نمایش هشدار هنگام نداشتن مهارت موردنیاز توسط کارمند
    def test_plan_serializer_warns_when_assignee_lacks_required_skill(self):
        from assets.serializers import PreventiveMaintenancePlanSerializer

        required_skill = MaintenanceSkill.objects.create(
            name="Required Electrical Skill"
        )
        self.asset.maintenance_skill = required_skill
        self.asset.save(update_fields=["maintenance_skill"])

        serializer = PreventiveMaintenancePlanSerializer(self.plan)

        self.assertIsNotNone(serializer.data["skill_warning"])
        self.assertIn(
            required_skill.name,
            serializer.data["skill_warning"],
        )

    # بررسی عدم نمایش هشدار هنگام داشتن مهارت موردنیاز توسط کارمند
    def test_plan_serializer_has_no_warning_when_assignee_has_required_skill(self):
        from assets.serializers import PreventiveMaintenancePlanSerializer

        required_skill = MaintenanceSkill.objects.create(
            name="Required Mechanical Skill"
        )
        required_skill.employees.add(self.maintenance)

        self.asset.maintenance_skill = required_skill
        self.asset.save(update_fields=["maintenance_skill"])

        serializer = PreventiveMaintenancePlanSerializer(self.plan)

        self.assertIsNone(serializer.data["skill_warning"])

    # بررسی عدم نمایش هشدار برای دارایی بدون مهارت تعمیراتی مشخص
    def test_plan_serializer_has_no_warning_without_required_skill(self):
        from assets.serializers import PreventiveMaintenancePlanSerializer

        self.asset.maintenance_skill = None
        self.asset.save(update_fields=["maintenance_skill"])

        serializer = PreventiveMaintenancePlanSerializer(self.plan)

        self.assertIsNone(serializer.data["skill_warning"])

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

        # بررسی جلوگیری از ثبت سرویس توسط کارمند تعمیرات غیرمسئول
    def test_other_maintenance_cannot_record_service(self):
        self.client.force_authenticate(self.other_maintenance)

        response = self.client.post(
            reverse(
                "preventive-maintenance-plan-record-service",
                args=[self.plan.pk],
            ),
            {
                "description": "Unauthorized service",
                "cost": "500",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 404)

        self.assertFalse(
            PreventiveMaintenanceRecord.objects.filter(
                plan=self.plan
            ).exists()
        )

        self.assertFalse(
            Expense.objects.filter(
                title=f"Preventive Maintenance: {self.plan.title}"
            ).exists()
        )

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

    # بررسی عدم دسترسی خانه‌داری به برنامه‌های سرویس دوره‌ای
    def test_housekeeping_cannot_access_plans(self):
        housekeeping = User.objects.create_user(
            username="plan_housekeeping",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )

        self.client.force_authenticate(housekeeping)

        response = self.client.get(self.plans_url)

        self.assertEqual(response.status_code, 403)

    # بررسی عدم دسترسی انبار به برنامه‌های سرویس دوره‌ای
    def test_inventory_cannot_access_plans(self):
        inventory = User.objects.create_user(
            username="plan_inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.client.force_authenticate(inventory)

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

    # بررسی محدوده زمانی و مرزهای فهرست برنامه‌های نزدیک به سررسید
    def test_upcoming_plans_includes_boundary_dates_only(self):
        today = timezone.localdate()

        due_today = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Due today",
            interval_days=30,
            next_due_date=today,
            assigned_to=self.maintenance,
        )

        due_in_30_days = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Due in 30 days",
            interval_days=30,
            next_due_date=today + timedelta(days=30),
            assigned_to=self.maintenance,
        )

        due_in_31_days = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Due in 31 days",
            interval_days=30,
            next_due_date=today + timedelta(days=31),
            assigned_to=self.maintenance,
        )

        inactive_plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Inactive upcoming plan",
            interval_days=30,
            next_due_date=today + timedelta(days=5),
            assigned_to=self.maintenance,
            is_active=False,
        )

        self.client.force_authenticate(self.manager)

        response = self.client.get(
            reverse("preventive-maintenance-plan-upcoming")
        )

        self.assertEqual(response.status_code, 200)

        ids = [item["id"] for item in response.data]

        self.assertIn(due_today.pk, ids)
        self.assertIn(due_in_30_days.pk, ids)
        self.assertNotIn(due_in_31_days.pk, ids)
        self.assertNotIn(inactive_plan.pk, ids)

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

        # بررسی مرز تاریخ امروز و حذف برنامه‌های غیرفعال از فهرست عقب‌افتاده
    def test_overdue_plans_excludes_today_and_inactive_plans(self):
        today = timezone.localdate()

        overdue_plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Yesterday overdue",
            interval_days=30,
            next_due_date=today - timedelta(days=1),
            assigned_to=self.maintenance,
        )

        due_today = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Due today",
            interval_days=30,
            next_due_date=today,
            assigned_to=self.maintenance,
        )

        inactive_overdue = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Inactive overdue",
            interval_days=30,
            next_due_date=today - timedelta(days=5),
            assigned_to=self.maintenance,
            is_active=False,
        )

        self.client.force_authenticate(self.manager)

        response = self.client.get(
            reverse("preventive-maintenance-plan-overdue")
        )

        self.assertEqual(response.status_code, 200)

        ids = [item["id"] for item in response.data]

        self.assertIn(overdue_plan.pk, ids)
        self.assertNotIn(due_today.pk, ids)
        self.assertNotIn(inactive_overdue.pk, ids)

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

    # بررسی ثبت سرویس بدون ایجاد هزینه در صورت صفر بودن مبلغ
    def test_record_service_with_zero_cost_does_not_create_expense(self):
        self.client.force_authenticate(self.manager)
        today = timezone.localdate()
        expenses_before = Expense.objects.count()

        response = self.client.post(
            reverse(
                "preventive-maintenance-plan-record-service",
                args=[self.plan.pk],
            ),
            {
                "description": "Free preventive maintenance",
                "cost": "0",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)

        self.plan.refresh_from_db()
        record = PreventiveMaintenanceRecord.objects.get(plan=self.plan)

        self.assertEqual(record.serviced_on, today)
        self.assertEqual(record.cost, Decimal("0"))
        self.assertIsNone(record.expense)

        self.assertEqual(self.plan.last_service_date, today)
        self.assertEqual(
            self.plan.next_due_date,
            today + timedelta(days=self.plan.interval_days),
        )
        self.assertEqual(
            self.plan.last_generated_due_date,
            self.plan.next_due_date,
        )

        # اطمینان از اینکه برای سرویس رایگان هزینه‌ای ایجاد نشده است
        self.assertEqual(Expense.objects.count(), expenses_before)

        # اطمینان از ثبت سابقه سرویس در تاریخچه دارایی
        self.assertTrue(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="PREVENTIVE_SERVICE",
            ).exists()
        )

    # بررسی جلوگیری از جعل هویت ثبت‌کننده سرویس
    def test_record_service_uses_authenticated_user_as_performed_by(self):
        self.client.force_authenticate(self.maintenance)

        response = self.client.post(
            reverse(
                "preventive-maintenance-plan-record-service",
                args=[self.plan.pk],
            ),
            {
                "description": "Filter replacement",
                "cost": "500",
                "performed_by": self.manager.pk,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)

        record = PreventiveMaintenanceRecord.objects.get(
            plan=self.plan
        )

        self.assertEqual(record.performed_by, self.maintenance)
        self.assertNotEqual(record.performed_by, self.manager)

    # بررسی جلوگیری از ثبت سرویس تکراری برای یک برنامه در همان روز
    def test_record_service_cannot_be_registered_twice_in_one_day(self):
        self.client.force_authenticate(self.manager)

        url = reverse(
            "preventive-maintenance-plan-record-service",
            args=[self.plan.pk],
        )

        first_response = self.client.post(
            url,
            {
                "description": "Filter replacement",
                "cost": "1250.50",
            },
            format="json",
        )

        self.assertEqual(first_response.status_code, 201)

        second_response = self.client.post(
            url,
            {
                "description": "Duplicate service",
                "cost": "2000.00",
            },
            format="json",
        )

        self.assertEqual(second_response.status_code, 400)

        self.assertEqual(
            PreventiveMaintenanceRecord.objects.filter(
                plan=self.plan,
            ).count(),
            1,
        )

        self.assertEqual(
            Expense.objects.filter(
                title=f"Preventive Maintenance: {self.plan.title}",
            ).count(),
            1,
        )

        self.assertEqual(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="PREVENTIVE_SERVICE",
            ).count(),
            1,
        )

    # بررسی جلوگیری از ثبت سرویس و آثار جانبی برای برنامه غیرفعال
    def test_inactive_plan_cannot_record_service(self):
        self.plan.is_active = False
        self.plan.save()

        self.client.force_authenticate(self.manager)

        response = self.client.post(
            reverse(
                "preventive-maintenance-plan-record-service",
                args=[self.plan.pk],
            ),
            {
                "description": "Service",
                "cost": "100",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)

        self.assertFalse(
            PreventiveMaintenanceRecord.objects.filter(
                plan=self.plan
            ).exists()
        )

        self.assertFalse(
            Expense.objects.filter(
                title=f"Preventive Maintenance: {self.plan.title}"
            ).exists()
        )

        self.assertFalse(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="PREVENTIVE_SERVICE",
            ).exists()
        )

        self.plan.refresh_from_db()

        self.assertIsNone(self.plan.last_service_date)
        self.assertEqual(
            self.plan.next_due_date,
            timezone.localdate() + timedelta(days=10),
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

    # بررسی رد تاریخ سرویس در آینده در سریالایزر سابقه سرویس
    def test_record_serializer_rejects_future_service_date(self):
        from assets.serializers import PreventiveMaintenanceRecordSerializer

        serializer = PreventiveMaintenanceRecordSerializer(
            data={
                "plan": self.plan.pk,
                "asset": self.asset.pk,
                "serviced_on": (
                    timezone.localdate() + timedelta(days=1)
                ).isoformat(),
                "cost": "100",
            }
        )

        self.assertFalse(serializer.is_valid())
        self.assertIn("serviced_on", serializer.errors)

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

    # بررسی محدود بودن سوابق سرویس تعمیرات به برنامه‌های تخصیص‌یافته
    def test_maintenance_sees_only_records_of_assigned_plans(self):
        other_plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Other employee plan",
            interval_days=14,
            next_due_date=timezone.localdate() + timedelta(days=14),
            assigned_to=self.other_maintenance,
        )

        own_record = PreventiveMaintenanceRecord.objects.create(
            asset=self.asset,
            plan=self.plan,
            serviced_on=timezone.localdate(),
            performed_by=self.maintenance,
        )

        other_record = PreventiveMaintenanceRecord.objects.create(
            asset=self.asset,
            plan=other_plan,
            serviced_on=timezone.localdate(),
            performed_by=self.other_maintenance,
        )

        self.client.force_authenticate(self.maintenance)

        response = self.client.get(self.records_url)

        self.assertEqual(response.status_code, 200)

        record_ids = [item["id"] for item in response.data]

        self.assertIn(own_record.pk, record_ids)
        self.assertNotIn(other_record.pk, record_ids)

    # بررسی عدم دسترسی پذیرش به سوابق سرویس
    def test_reception_cannot_access_records(self):
        self.client.force_authenticate(self.reception)
        response = self.client.get(self.records_url)
        self.assertEqual(response.status_code, 403)

        # بررسی بازگشت کامل تغییرات در صورت شکست ایجاد هزینه سرویس
    def test_record_service_rolls_back_if_expense_creation_fails(self):
        self.client.force_authenticate(self.manager)

        original_next_due_date = self.plan.next_due_date

        url = reverse(
            "preventive-maintenance-plan-record-service",
            args=[self.plan.pk],
        )

        with patch(
            "assets.views.Expense.objects.create",
            side_effect=Exception("Expense creation failed"),
        ):
            with self.assertRaises(Exception):
                self.client.post(
                    url,
                    {
                        "description": "Filter replacement",
                        "cost": "1250.50",
                    },
                    format="json",
                )

        self.plan.refresh_from_db()

        self.assertFalse(
            PreventiveMaintenanceRecord.objects.filter(
                plan=self.plan
            ).exists()
        )

        self.assertFalse(
            Expense.objects.filter(
                title=f"Preventive Maintenance: {self.plan.title}"
            ).exists()
        )

        self.assertFalse(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="PREVENTIVE_SERVICE",
            ).exists()
        )

        self.assertIsNone(self.plan.last_service_date)
        self.assertEqual(
            self.plan.next_due_date,
            original_next_due_date,
        )
        # بررسی بازگشت کامل تغییرات در صورت شکست ایجاد تاریخچه دارایی
    def test_record_service_rolls_back_if_asset_history_creation_fails(self):
        self.client.force_authenticate(self.manager)

        original_next_due_date = self.plan.next_due_date

        url = reverse(
            "preventive-maintenance-plan-record-service",
            args=[self.plan.pk],
        )

        with patch(
            "assets.views.AssetHistory.objects.create",
            side_effect=Exception("Asset history creation failed"),
        ):
            with self.assertRaises(Exception):
                self.client.post(
                    url,
                    {
                        "description": "Filter replacement",
                        "cost": "1250.50",
                    },
                    format="json",
                )

        self.plan.refresh_from_db()

        self.assertFalse(
            PreventiveMaintenanceRecord.objects.filter(
                plan=self.plan
            ).exists()
        )

        self.assertFalse(
            Expense.objects.filter(
                title=f"Preventive Maintenance: {self.plan.title}"
            ).exists()
        )

        self.assertFalse(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="PREVENTIVE_SERVICE",
            ).exists()
        )

        self.assertIsNone(self.plan.last_service_date)
        self.assertEqual(
            self.plan.next_due_date,
            original_next_due_date,
        )

        # بررسی جلوگیری از جعل هویت ایجادکننده برنامه سرویس
    def test_plan_uses_authenticated_user_as_created_by(self):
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
                "created_by": self.reception.pk,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 201)

        plan = PreventiveMaintenancePlan.objects.get(
            title="Quarterly service"
        )

        self.assertEqual(plan.created_by, self.manager)
        self.assertNotEqual(plan.created_by, self.reception)

        # بررسی جلوگیری از تخصیص برنامه سرویس به کارمند تعمیرات غیرفعال
    def test_plan_rejects_inactive_maintenance_assignee(self):
        inactive_employee = User.objects.create_user(
            username="inactive_maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
            is_active=False,
        )

        self.client.force_authenticate(self.manager)

        response = self.client.post(
            self.plans_url,
            {
                "asset": self.asset.pk,
                "title": "Inactive employee plan",
                "interval_days": 30,
                "next_due_date": (
                    timezone.localdate() + timedelta(days=30)
                ).isoformat(),
                "assigned_to": inactive_employee.pk,
            },
            format="json",
        )

        self.assertEqual(response.status_code, 400)
        self.assertFalse(
            PreventiveMaintenancePlan.objects.filter(
                title="Inactive employee plan"
            ).exists()
        )

@skipUnlessDBFeature("has_select_for_update")
class PreventiveMaintenanceConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="concurrent_plan_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.maintenance = User.objects.create_user(
            username="concurrent_maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )

        self.room = Room.objects.create(
            number="901",
            floor=9,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.asset = Asset.objects.create(
            code="AC-901",
            name="Concurrent Maintenance AC",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.room,
        )

        today = timezone.localdate()

        self.plan = PreventiveMaintenancePlan.objects.create(
            asset=self.asset,
            title="Concurrent monthly service",
            interval_days=30,
            next_due_date=today + timedelta(days=30),
            assigned_to=self.maintenance,
            created_by=self.manager,
        )

        self.service_url = reverse(
            "preventive-maintenance-plan-record-service",
            kwargs={"pk": self.plan.pk},
        )

    def send_service_request(self, barrier):
        close_old_connections()

        try:
            client = APIClient()

            manager = User.objects.get(pk=self.manager.pk)
            client.force_authenticate(user=manager)

            # هم‌زمان‌سازی شروع دو درخواست مستقل
            barrier.wait(timeout=15)

            response = client.post(
                self.service_url,
                {
                    "description": "Concurrent preventive service",
                    "cost": "1500.00",
                },
                format="json",
            )

            return response.status_code

        finally:
            close_old_connections()

    # بررسی جلوگیری از ثبت هم‌زمان سرویس تکراری برای یک برنامه
    def test_concurrent_service_requests_create_only_one_record(self):
        barrier = Barrier(2)

        with ThreadPoolExecutor(max_workers=2) as executor:
            first_request = executor.submit(
                self.send_service_request,
                barrier,
            )
            second_request = executor.submit(
                self.send_service_request,
                barrier,
            )

            response_statuses = [
                first_request.result(timeout=30),
                second_request.result(timeout=30),
            ]

        self.assertCountEqual(
            response_statuses,
            [
                status.HTTP_201_CREATED,
                status.HTTP_400_BAD_REQUEST,
            ],
        )

        # فقط یک رکورد سرویس باید ایجاد شده باشد
        self.assertEqual(
            PreventiveMaintenanceRecord.objects.filter(
                plan=self.plan,
            ).count(),
            1,
        )

        # هزینه متناظر با سرویس نیز فقط یک بار ثبت شود
        self.assertEqual(
            Expense.objects.filter(
                title=f"Preventive Maintenance: {self.plan.title}",
            ).count(),
            1,
        )

        # سابقه سرویس دارایی نباید تکراری باشد
        self.assertEqual(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="PREVENTIVE_SERVICE",
            ).count(),
            1,
        )

@skipUnlessDBFeature("has_select_for_update")
class AssetConcurrencyTests(TransactionTestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="concurrent_asset_manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )

        self.maintenance = User.objects.create_user(
            username="concurrent_asset_maintenance",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )

        self.room = Room.objects.create(
            number="902",
            floor=9,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.skill = MaintenanceSkill.objects.create(
            name="Concurrent Mechanical",
        )
        self.skill.employees.add(self.maintenance)

        self.asset = Asset.objects.create(
            code="AC-902",
            name="Concurrent Room AC",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.room,
            maintenance_skill=self.skill,
        )

        self.asset_url = reverse(
            "asset-detail",
            kwargs={"pk": self.asset.pk},
        )

    def update_asset_status(self, barrier):
        close_old_connections()

        try:
            client = APIClient()
            manager = User.objects.get(pk=self.manager.pk)
            client.force_authenticate(user=manager)

            # هم‌زمان‌سازی شروع دو درخواست مستقل
            barrier.wait(timeout=15)

            response = client.patch(
                self.asset_url,
                {"status": Asset.Status.UNDER_MAINTENANCE},
                format="json",
            )

            return response.status_code

        finally:
            close_old_connections()

    # بررسی جلوگیری از ایجاد تیکت تکراری در تغییر وضعیت هم‌زمان دارایی
    def test_concurrent_status_updates_create_only_one_ticket(self):
        barrier = Barrier(2)

        with ThreadPoolExecutor(max_workers=2) as executor:
            first_request = executor.submit(
                self.update_asset_status,
                barrier,
            )
            second_request = executor.submit(
                self.update_asset_status,
                barrier,
            )

            response_statuses = [
                first_request.result(timeout=30),
                second_request.result(timeout=30),
            ]

        self.assertCountEqual(
            response_statuses,
            [
                status.HTTP_200_OK,
                status.HTTP_200_OK,
            ],
        )

        self.asset.refresh_from_db()

        self.assertEqual(
            self.asset.status,
            Asset.Status.UNDER_MAINTENANCE,
        )

        # فقط یک تیکت فعال برای دارایی ایجاد شده باشد
        self.assertEqual(
            MaintenanceTicket.objects.filter(
                asset=self.asset,
                status__in=[
                    MaintenanceTicket.Status.OPEN,
                    MaintenanceTicket.Status.IN_PROGRESS,
                ],
            ).count(),
            1,
        )

        # تغییر وضعیت دارایی فقط یک بار در تاریخچه ثبت شده باشد
        self.assertEqual(
            AssetHistory.objects.filter(
                asset=self.asset,
                action="STATUS_CHANGED",
            ).count(),
            1,
        )