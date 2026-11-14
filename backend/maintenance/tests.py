from django.test import TestCase
from django.urls import reverse

from rest_framework import status
from rest_framework.test import APIClient

from users.models import User, MaintenanceSkill
from rooms.models import Room
from hotel_timeline.models import TimelineEvent
from notifications.models import Notification

from .models import MaintenanceTicket


class MaintenanceTicketModelTests(TestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="manager",
            password="TestPass123!",
            role=User.Role.MANAGER,
        )
        self.maintenance_employee = User.objects.create_user(
            username="tech",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )
        self.room = Room.objects.create(
            number="501",
            floor=5,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

    # بررسی مقدارهای پیش‌فرض تیکت جدید تعمیرات
    def test_ticket_default_values(self):
        ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
        )

        self.assertEqual(ticket.priority, MaintenanceTicket.Priority.MEDIUM)
        self.assertEqual(ticket.status, MaintenanceTicket.Status.OPEN)
        self.assertIsNone(ticket.resolved_at)

    # بررسی تغییر وضعیت اتاق به MAINTENANCE هنگام ایجاد تیکت فعال
    def test_creating_open_ticket_marks_room_maintenance(self):
        MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
        )

        self.room.refresh_from_db()
        self.assertEqual(self.room.status, Room.RoomStatus.MAINTENANCE)

    # بررسی ثبت زمان حل شدن تیکت هنگام تغییر وضعیت به RESOLVED
    def test_resolving_ticket_sets_resolved_at(self):
        ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
        )
        ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        ticket.save()

        ticket.status = MaintenanceTicket.Status.RESOLVED
        ticket.save()

        self.assertIsNotNone(ticket.resolved_at)

    # بررسی حفظ وضعیت MAINTENANCE اتاق در صورت وجود تیکت فعال دیگر
    def test_resolving_ticket_keeps_room_in_maintenance_if_another_active_ticket_exists(self):
        first_ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
        )
        second_ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken AC",
            description="The air conditioner does not work.",
        )

        first_ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        first_ticket.save()
        first_ticket.status = MaintenanceTicket.Status.RESOLVED
        first_ticket.save()

        self.room.refresh_from_db()
        self.assertEqual(self.room.status, Room.RoomStatus.MAINTENANCE)
        self.assertEqual(second_ticket.status, MaintenanceTicket.Status.OPEN)

    # بررسی آزاد شدن اتاق پس از حل آخرین تیکت فعال
    def test_resolving_last_active_ticket_makes_room_available(self):
        ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
        )
        ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        ticket.save()
        ticket.status = MaintenanceTicket.Status.RESOLVED
        ticket.save()

        self.room.refresh_from_db()
        self.assertEqual(self.room.status, Room.RoomStatus.AVAILABLE)

    # بررسی باقی ماندن اتاق در وضعیت CLEANING در صورت وجود کار نظافت فعال
    def test_resolving_ticket_keeps_room_cleaning_if_housekeeping_is_active(self):
        from housekeeping.models import HousekeepingTask

        ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
        )
        HousekeepingTask.objects.create(
            room=self.room,
            status=HousekeepingTask.Status.PENDING,
        )

        ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        ticket.save()
        ticket.status = MaintenanceTicket.Status.RESOLVED
        ticket.save()

        self.room.refresh_from_db()
        self.assertEqual(self.room.status, Room.RoomStatus.CLEANING)

    # بررسی ایجاد اعلان برای مدیران هنگام ثبت تیکت با اولویت HIGH
    def test_high_priority_ticket_notifies_managers(self):
        MaintenanceTicket.objects.create(
            room=self.room,
            title="Urgent light issue",
            description="The light does not work.",
            priority=MaintenanceTicket.Priority.HIGH,
        )

        self.assertTrue(
            Notification.objects.filter(
                recipient=self.manager,
                title="Maintenance Alert",
            ).exists()
        )

    # بررسی عدم ایجاد اعلان اولویت بالا برای تیکت MEDIUM
    def test_medium_priority_ticket_does_not_create_maintenance_alert(self):
        MaintenanceTicket.objects.create(
            room=self.room,
            title="Minor light issue",
            description="The light does not work.",
            priority=MaintenanceTicket.Priority.MEDIUM,
        )

        self.assertFalse(
            Notification.objects.filter(
                recipient=self.manager,
                title="Maintenance Alert",
            ).exists()
        )

    # بررسی ثبت رویداد شروع تعمیرات در تایم‌لاین
    def test_starting_ticket_creates_timeline_event(self):
        ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
        )

        ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        ticket.save(actor=self.maintenance_employee)

        self.assertTrue(
            TimelineEvent.objects.filter(
                title="Maintenance Started",
                room_number=self.room.number,
            ).exists()
        )

    # بررسی ثبت رویداد حل شدن تعمیرات در تایم‌لاین
    def test_resolving_ticket_creates_timeline_event(self):
        ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
        )
        ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        ticket.save()
        ticket.status = MaintenanceTicket.Status.RESOLVED
        ticket.save(actor=self.maintenance_employee)

        self.assertTrue(
            TimelineEvent.objects.filter(
                title="Maintenance Resolved",
                room_number=self.room.number,
            ).exists()
        )


class MaintenanceTicketAPITests(TestCase):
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
        self.inventory = User.objects.create_user(
            username="inventory",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.housekeeping = User.objects.create_user(
            username="housekeeping",
            password="TestPass123!",
            role=User.Role.HOUSEKEEPING,
        )
        self.tech = User.objects.create_user(
            username="tech",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )
        self.other_tech = User.objects.create_user(
            username="othertech",
            password="TestPass123!",
            role=User.Role.MAINTENANCE,
        )

        self.skill = MaintenanceSkill.objects.create(name="Electrical")
        self.tech.maintenance_skills.add(self.skill)

        self.room = Room.objects.create(
            number="502",
            floor=5,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )
        self.other_room = Room.objects.create(
            number="503",
            floor=5,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

        self.ticket = MaintenanceTicket.objects.create(
            room=self.room,
            title="Broken light",
            description="The light does not work.",
            assigned_to=self.tech,
            skill=self.skill,
        )

        self.list_url = reverse("maintenance-list")
        self.detail_url = reverse(
            "maintenance-detail",
            args=[self.ticket.id],
        )

    # بررسی نیاز به ورود برای مشاهده فهرست تیکت‌ها
    def test_unauthenticated_user_cannot_list_tickets(self):
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    # بررسی دسترسی مدیر به فهرست تیکت‌ها
    def test_manager_can_list_tickets(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی مشاهده تیکت‌های اختصاص‌یافته به کارمند تعمیرات
    def test_maintenance_employee_sees_assigned_tickets(self):
        self.client.force_authenticate(user=self.tech)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data), 1)
        self.assertEqual(response.data[0]["id"], self.ticket.id)

    # بررسی عدم مشاهده تیکت اختصاص‌یافته به کارمند دیگر
    def test_maintenance_employee_cannot_see_other_employee_ticket(self):
        self.client.force_authenticate(user=self.other_tech)
        response = self.client.get(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # بررسی جلوگیری از دسترسی کارمند پذیرش به تیکت‌های تعمیرات
    def test_reception_cannot_list_tickets(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از مشاهده تیکت‌های تعمیرات توسط انباردار
    def test_inventory_cannot_list_tickets(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از مشاهده تیکت‌های تعمیرات توسط خانه‌داری
    def test_housekeeping_cannot_list_tickets(self):
        self.client.force_authenticate(user=self.housekeeping)
        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از بستن تیکت توسط نیروی تعمیرات
    def test_maintenance_employee_cannot_close_ticket(self):
        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-close", args=[self.ticket.id])
        )

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از شروع تیکت اختصاص‌یافته به نیروی تعمیرات دیگر
    def test_maintenance_employee_cannot_start_other_employee_ticket(self):
        self.other_tech.maintenance_skills.add(self.skill)
        other_ticket = MaintenanceTicket.objects.create(
            room=self.other_room,
            title="Other employee ticket",
            description="Assigned to another employee.",
            assigned_to=self.other_tech,
            skill=self.skill,
        )
        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-start", args=[other_ticket.id])
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # بررسی جلوگیری از حل تیکت اختصاص‌یافته به نیروی تعمیرات دیگر
    def test_maintenance_employee_cannot_resolve_other_employee_ticket(self):
        self.other_tech.maintenance_skills.add(self.skill)
        other_ticket = MaintenanceTicket.objects.create(
            room=self.other_room,
            title="Other employee ticket",
            description="Assigned to another employee.",
            status=MaintenanceTicket.Status.IN_PROGRESS,
            assigned_to=self.other_tech,
            skill=self.skill,
        )
        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-resolve", args=[other_ticket.id])
        )

        self.assertEqual(response.status_code, status.HTTP_404_NOT_FOUND)

    # بررسی ایجاد تیکت تعمیرات توسط مدیر
    def test_manager_can_create_ticket(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.list_url,
            {
                "room": self.other_room.id,
                "title": "Broken window",
                "description": "The window does not close.",
                "priority": "MEDIUM",
                "skill": self.skill.id,
                "assigned_to": self.tech.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            MaintenanceTicket.objects.filter(
                title="Broken window",
                room=self.other_room,
            ).exists()
        )
        # بررسی ثبت تنها یک رویداد ایجاد تیکت در تایم‌لاین
        self.assertEqual(
            TimelineEvent.objects.filter(
                title="Maintenance Created",
                room_number=self.other_room.number,
            ).count(),
            1,
        )

        # بررسی جلوگیری از تغییر دستی وضعیت تیکت توسط مدیر
    def test_manager_cannot_manually_change_ticket_status(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"status": "CLOSED"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.ticket.refresh_from_db()
        self.assertEqual(
            self.ticket.status,
            MaintenanceTicket.Status.OPEN,
        )

    # بررسی ثبت مدیر ایجادکننده تیکت در تاریخچه هتل
    def test_manager_is_recorded_as_actor_when_creating_ticket(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "room": self.room.id,
                "title": "Actor Test",
                "description": "Testing timeline actor.",
                "priority": "MEDIUM",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        # بررسی ثبت مدیر ایجادکننده در رویداد تاریخچه
        event_exists = TimelineEvent.objects.filter(
            title="Maintenance Created",
            room_number=self.room.number,
            actor=self.manager,
        ).exists()

        self.assertTrue(event_exists)

    # بررسی جلوگیری از ایجاد تیکت توسط کارمند تعمیرات
    def test_maintenance_employee_cannot_create_ticket(self):
        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            self.list_url,
            {
                "room": self.other_room.id,
                "title": "Broken window",
                "description": "The window does not close.",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از اختصاص تیکت به کارمند غیرتعمیرات
    def test_manager_cannot_assign_ticket_to_reception(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.list_url,
            {
                "room": self.other_room.id,
                "title": "Broken window",
                "description": "The window does not close.",
                "assigned_to": self.reception.id,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی جلوگیری از اختصاص تیکت به کارمند غیرفعال
    def test_manager_cannot_assign_ticket_to_inactive_employee(self):
        self.tech.is_active = False
        self.tech.save()

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.list_url,
            {
                "room": self.other_room.id,
                "title": "Broken window",
                "description": "The window does not close.",
                "assigned_to": self.tech.id,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی جلوگیری از اختصاص تیکت به کارمند فاقد مهارت انتخاب‌شده
    def test_manager_cannot_assign_ticket_to_employee_without_skill(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.list_url,
            {
                "room": self.other_room.id,
                "title": "Broken window",
                "description": "The window does not close.",
                "skill": self.skill.id,
                "assigned_to": self.other_tech.id,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی شروع تیکت OPEN توسط کارمند تعمیرات مسئول آن
    def test_assigned_employee_can_start_ticket(self):
        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-start", args=[self.ticket.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.ticket.refresh_from_db()
        self.assertEqual(
            self.ticket.status,
            MaintenanceTicket.Status.IN_PROGRESS,
        )

    # بررسی جلوگیری از شروع دوباره تیکت در حال انجام
    def test_cannot_start_ticket_twice(self):
        self.ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        self.ticket.save()

        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-start", args=[self.ticket.id])
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی جلوگیری از حل تیکتی که هنوز شروع نشده است
    def test_cannot_resolve_open_ticket(self):
        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-resolve", args=[self.ticket.id])
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی حل تیکت IN_PROGRESS توسط کارمند تعمیرات مسئول
    def test_assigned_employee_can_resolve_ticket(self):
        self.ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        self.ticket.save()

        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-resolve", args=[self.ticket.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.ticket.refresh_from_db()
        self.assertEqual(
            self.ticket.status,
            MaintenanceTicket.Status.RESOLVED,
        )
        self.assertIsNotNone(self.ticket.resolved_at)

    # بررسی جلوگیری از بستن تیکت قبل از حل شدن آن
    def test_cannot_close_unresolved_ticket(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("maintenance-close", args=[self.ticket.id])
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی بستن تیکت RESOLVED توسط مدیر
    def test_manager_can_close_resolved_ticket(self):
        self.ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        self.ticket.save()
        self.ticket.status = MaintenanceTicket.Status.RESOLVED
        self.ticket.save()

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("maintenance-close", args=[self.ticket.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.ticket.refresh_from_db()
        self.assertEqual(
            self.ticket.status,
            MaintenanceTicket.Status.CLOSED,
        )

    # بررسی جلوگیری از حذف تیکت CLOSED
    def test_closed_ticket_cannot_be_deleted(self):
        self.ticket.status = MaintenanceTicket.Status.CLOSED
        self.ticket.save()

        self.client.force_authenticate(user=self.manager)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی امکان حذف تیکت غیر CLOSED توسط مدیر
    def test_manager_can_delete_non_closed_ticket(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.delete(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(
            MaintenanceTicket.objects.filter(pk=self.ticket.pk).exists()
        )

    def test_deleting_last_active_ticket_refreshes_room_status(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)

        self.room.refresh_from_db()

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

    # بررسی جلوگیری از تغییر تیکت توسط کارمند تعمیرات
    def test_maintenance_employee_cannot_update_ticket(self):
        self.client.force_authenticate(user=self.tech)
        response = self.client.patch(
            self.detail_url,
            {"title": "Changed title"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از حذف تیکت توسط کارمند تعمیرات
    def test_maintenance_employee_cannot_delete_ticket(self):
        self.client.force_authenticate(user=self.tech)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

        # بررسی به‌روزرسانی وضعیت اتاق قبلی پس از انتقال تیکت تعمیرات
    def test_updating_ticket_room_refreshes_old_room_status(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"room": self.other_room.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.room.refresh_from_db()

        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

        # بررسی جلوگیری از تغییر مسئول تیکت به نیروی فاقد مهارت موردنیاز
    def test_manager_cannot_assign_ticket_to_employee_without_existing_skill(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"assigned_to": self.other_tech.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی جلوگیری از انتخاب دارایی متعلق به اتاق دیگر
    def test_manager_cannot_assign_asset_from_another_room(self):
        from assets.models import Asset

        asset = Asset.objects.create(
            code="AC-503",
            name="Air Conditioner",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.other_room,
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "room": self.room.id,
                "asset": asset.id,
                "title": "Broken AC",
                "description": "The air conditioner does not work.",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی جلوگیری از تغییر اتاق تیکت بدون تغییر دارایی ناسازگار
    def test_manager_cannot_change_room_while_keeping_asset_from_old_room(self):
        from assets.models import Asset

        asset = Asset.objects.create(
            code="AC-502",
            name="Air Conditioner",
            asset_type=Asset.AssetType.AIR_CONDITIONER,
            room=self.room,
        )

        self.ticket.asset = asset
        self.ticket.save()

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"room": self.other_room.id},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی ثبت خودکار مدیر به‌عنوان گزارش‌دهنده تیکت
    def test_manager_cannot_set_another_reporter_when_creating_ticket(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "room": self.other_room.id,
                "title": "Reporter Test",
                "description": "Testing reported_by protection.",
                "reported_by": self.reception.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        ticket = MaintenanceTicket.objects.get(
            title="Reporter Test"
        )
        self.assertEqual(ticket.reported_by, self.manager)

    # بررسی امکان شروع تیکت موجود پس از غیرفعال‌شدن اتاق
    def test_assigned_employee_can_start_ticket_for_inactive_room(self):
        self.room.is_active = False
        self.room.save()

        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-start", args=[self.ticket.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.ticket.refresh_from_db()
        self.assertEqual(
            self.ticket.status,
            MaintenanceTicket.Status.IN_PROGRESS,
        )

    # بررسی امکان حل تیکت موجود پس از غیرفعال‌شدن اتاق
    def test_assigned_employee_can_resolve_ticket_for_inactive_room(self):
        self.ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        self.ticket.save()

        self.room.is_active = False
        self.room.save()

        self.client.force_authenticate(user=self.tech)
        response = self.client.post(
            reverse("maintenance-resolve", args=[self.ticket.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.ticket.refresh_from_db()
        self.assertEqual(
            self.ticket.status,
            MaintenanceTicket.Status.RESOLVED,
        )
        self.assertIsNotNone(self.ticket.resolved_at)