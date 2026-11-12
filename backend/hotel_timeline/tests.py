
from django.test import TestCase
from django.urls import reverse
from rest_framework.test import APITestCase
from rest_framework import status

from users.models import User
from .models import TimelineEvent
from .utils import create_timeline_event
from rest_framework_simplejwt.tokens import RefreshToken


class TimelineEventModelTests(TestCase):
    # تست ایجاد رویداد و بررسی مقادیر پیش‌فرض
    def test_create_timeline_event_with_defaults(self):
        event = TimelineEvent.objects.create(
            title="Test Event"
        )

        self.assertEqual(event.title, "Test Event")
        self.assertEqual(event.description, "")
        self.assertEqual(
            event.event_type,
            TimelineEvent.EventType.GENERAL,
        )
        self.assertEqual(event.room_number, "")
        self.assertIsNone(event.actor)
        self.assertIsNotNone(event.created_at)

    # تست نمایش متنی رویداد
    def test_event_string_representation(self):
        event = TimelineEvent.objects.create(
            title="Room Checked In"
        )

        self.assertEqual(str(event), "Room Checked In")

    # تست ایجاد رویداد با تمام اطلاعات
    def test_create_event_with_all_fields(self):
        actor = User.objects.create_user(
            username="timeline_manager",
            password="TestPass123!",
            role="MANAGER",
        )

        event = TimelineEvent.objects.create(
            title="Maintenance Completed",
            description="Air conditioner repaired",
            event_type=TimelineEvent.EventType.MAINTENANCE,
            room_number="101",
            actor=actor,
        )

        self.assertEqual(event.description, "Air conditioner repaired")
        self.assertEqual(
            event.event_type,
            TimelineEvent.EventType.MAINTENANCE,
        )
        self.assertEqual(event.room_number, "101")
        self.assertEqual(event.actor, actor)

    # تست باقی ماندن رویداد پس از حذف کاربر ثبت‌کننده
    def test_event_survives_actor_deletion(self):
        actor = User.objects.create_user(
            username="timeline_actor",
            password="TestPass123!",
            role="MANAGER",
        )

        event = TimelineEvent.objects.create(
            title="Recorded Event",
            actor=actor,
        )

        actor.delete()
        event.refresh_from_db()

        self.assertIsNone(event.actor)

    # تست حداکثر طول عنوان
    def test_title_max_length(self):
        event = TimelineEvent(
            title="A" * 200
        )

        self.assertEqual(
            event._meta.get_field("title").max_length,
            200,
        )

    # تست حداکثر طول شماره اتاق
    def test_room_number_max_length(self):
        self.assertEqual(
            TimelineEvent._meta.get_field(
                "room_number"
            ).max_length,
            20,
        )


class TimelineEventUtilityTests(TestCase):
    # تست تابع ساخت رویداد با مقادیر پیش‌فرض
    def test_create_timeline_event_with_defaults(self):
        event = create_timeline_event(
            title="Utility Event"
        )

        self.assertEqual(event.title, "Utility Event")
        self.assertEqual(event.description, "")
        self.assertEqual(
            event.event_type,
            TimelineEvent.EventType.GENERAL,
        )
        self.assertEqual(event.room_number, "")
        self.assertIsNone(event.actor)

    # تست تابع ساخت رویداد با اطلاعات کامل
    def test_create_timeline_event_with_all_fields(self):
        actor = User.objects.create_user(
            username="utility_manager",
            password="TestPass123!",
            role="MANAGER",
        )

        event = create_timeline_event(
            title="Reservation Created",
            description="Reservation #15 created",
            event_type=TimelineEvent.EventType.RESERVATION,
            room_number="205",
            actor=actor,
        )

        self.assertEqual(event.title, "Reservation Created")
        self.assertEqual(
            event.description,
            "Reservation #15 created",
        )
        self.assertEqual(
            event.event_type,
            TimelineEvent.EventType.RESERVATION,
        )
        self.assertEqual(event.room_number, "205")
        self.assertEqual(event.actor, actor)


class TimelineEventAPITests(APITestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="timeline_api_manager",
            password="TestPass123!",
            role="MANAGER",
        )

        self.reception = User.objects.create_user(
            username="timeline_api_reception",
            password="TestPass123!",
            role="RECEPTION",
        )

        self.housekeeping = User.objects.create_user(
            username="timeline_api_housekeeping",
            password="TestPass123!",
            role="HOUSEKEEPING",
        )

        self.maintenance = User.objects.create_user(
            username="timeline_api_maintenance",
            password="TestPass123!",
            role="MAINTENANCE",
        )

        self.inventory = User.objects.create_user(
            username="timeline_api_inventory",
            password="TestPass123!",
            role="INVENTORY",
        )

        self.list_url = "/api/timeline/"

        self.event = TimelineEvent.objects.create(
            title="Test Timeline Event",
            description="Timeline description",
            event_type=TimelineEvent.EventType.GENERAL,
            room_number="101",
            actor=self.manager,
        )

    # تست دسترسی مدیر به فهرست رویدادها
    def test_manager_can_list_timeline_events(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("results", response.data)
        self.assertEqual(response.data["count"], 1)

    # تست دسترسی مدیر به جزئیات رویداد
    def test_manager_can_retrieve_timeline_event(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            f"{self.list_url}{self.event.id}/"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["title"],
            "Test Timeline Event",
        )

    # تست جلوگیری از دسترسی بدون احراز هویت
    def test_unauthenticated_user_cannot_list_events(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # تست جلوگیری از دسترسی پذیرش
    def test_reception_cannot_list_timeline_events(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # تست جلوگیری از دسترسی خانه‌داری
    def test_housekeeping_cannot_list_timeline_events(self):
        self.client.force_authenticate(user=self.housekeeping)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # تست جلوگیری از دسترسی تعمیرات
    def test_maintenance_cannot_list_timeline_events(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # تست جلوگیری از دسترسی انبارداری
    def test_inventory_cannot_list_timeline_events(self):
        self.client.force_authenticate(user=self.inventory)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # تست جلوگیری از مشاهده جزئیات رویداد توسط کاربران غیرمدیر
    def test_non_manager_cannot_retrieve_timeline_event(self):
        for user in [
            self.reception,
            self.housekeeping,
            self.maintenance,
            self.inventory,
        ]:
            with self.subTest(role=user.role):
                self.client.force_authenticate(user=user)

                response = self.client.get(
                    f"{self.list_url}{self.event.id}/"
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_403_FORBIDDEN,
                )

    # تست فقط خواندنی بودن API و جلوگیری از ایجاد رویداد
    def test_manager_cannot_create_event_through_api(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {"title": "New Event"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # تست جلوگیری از ویرایش رویداد از طریق API
    def test_manager_cannot_update_event_through_api(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            f"{self.list_url}{self.event.id}/",
            {"title": "Updated Event"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # تست جلوگیری از حذف رویداد از طریق API
    def test_manager_cannot_delete_event_through_api(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(
            f"{self.list_url}{self.event.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertTrue(
            TimelineEvent.objects.filter(
                pk=self.event.pk
            ).exists()
        )

    # تست نمایش نام کامل ثبت‌کننده رویداد
    def test_serializer_returns_actor_full_name(self):
        self.manager.first_name = "Test"
        self.manager.last_name = "Manager"
        self.manager.save()

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            f"{self.list_url}{self.event.id}/"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["actor_name"],
            "Test Manager",
        )

    # تست نمایش نام کاربری در صورت نبود نام کامل
    def test_serializer_returns_username_without_full_name(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            f"{self.list_url}{self.event.id}/"
        )

        self.assertEqual(
            response.data["actor_name"],
            self.manager.username,
        )

    # تست برگرداندن مقدار خالی برای رویداد بدون ثبت‌کننده
    def test_serializer_returns_none_when_actor_is_missing(self):
        event = TimelineEvent.objects.create(
            title="Event Without Actor"
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            f"{self.list_url}{event.id}/"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsNone(response.data["actor"])
        self.assertIsNone(response.data["actor_name"])

    # تست وجود فیلدهای مورد انتظار در پاسخ API
    def test_serializer_returns_expected_fields(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            f"{self.list_url}{self.event.id}/"
        )

        expected_fields = {
            "id",
            "title",
            "description",
            "event_type",
            "room_number",
            "actor",
            "actor_name",
            "created_at",
        }

        self.assertEqual(
            set(response.data.keys()),
            expected_fields,
        )

    # تست محدود بودن تعداد رویدادهای هر صفحه به ده مورد
    def test_timeline_pagination_page_size_is_ten(self):
        TimelineEvent.objects.bulk_create([
            TimelineEvent(title=f"Event {number}")
            for number in range(2, 13)
        ])

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 10)
        self.assertEqual(response.data["count"], 12)

    # تست مرتب‌سازی رویدادها بر اساس جدیدترین شناسه در زمان برابر
    def test_timeline_orders_by_created_at_and_id_descending(self):
        first = TimelineEvent.objects.create(
            title="First Event"
        )
        second = TimelineEvent.objects.create(
            title="Second Event"
        )

        TimelineEvent.objects.filter(
            pk__in=[first.pk, second.pk]
        ).update(created_at=self.event.created_at)

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        first_page_titles = [
            item["title"]
            for item in response.data["results"]
        ]

        self.assertLess(
            first_page_titles.index("Second Event"),
            first_page_titles.index("First Event"),
        )

        # تست جلوگیری از تغییر اندازه صفحه با پارامتر page_size
    def test_timeline_page_size_cannot_be_overridden(self):
        TimelineEvent.objects.bulk_create([
            TimelineEvent(title=f"Extra Event {number}")
            for number in range(2, 13)
        ])

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            self.list_url,
            {"page_size": 100},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(len(response.data["results"]), 10)
        self.assertEqual(response.data["count"], 12)

        # تست جلوگیری از دسترسی مدیر غیرفعال با احراز هویت واقعی JWT
    def test_inactive_manager_cannot_list_timeline_events(self):
        # ابتدا توکن معتبر برای مدیر فعال ایجاد می‌شود
        refresh = RefreshToken.for_user(self.manager)
        access_token = str(refresh.access_token)

        # سپس حساب مدیر غیرفعال می‌شود
        self.manager.is_active = False
        self.manager.save()

        self.client.credentials(
            HTTP_AUTHORIZATION=f"Bearer {access_token}"
        )

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # تست مدیریت شماره صفحه نامعتبر در فهرست رویدادها
    def test_invalid_page_number_returns_bad_request(self):
        self.client.force_authenticate(user=self.manager)
        self.client.raise_request_exception = False

        invalid_pages = ["invalid", "-1"]

        for page in invalid_pages:
            with self.subTest(page=page):
                response = self.client.get(
                    self.list_url,
                    {"page": page},
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_404_NOT_FOUND,
                )

        # تست پاسخ مناسب برای شناسه رویداد ناموجود
    def test_manager_cannot_retrieve_nonexistent_event(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            f"{self.list_url}999999/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_404_NOT_FOUND,
        )

    # تست جلوگیری از مشاهده جزئیات رویداد توسط کاربر احراز هویت‌نشده
    def test_unauthenticated_user_cannot_retrieve_timeline_event(self):
        response = self.client.get(
            f"{self.list_url}{self.event.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )