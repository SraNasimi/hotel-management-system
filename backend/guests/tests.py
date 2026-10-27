from django.test import TestCase
from rest_framework.test import APITestCase
from rest_framework import status
from django.urls import reverse

from users.models import User
from guests.models import Guest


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

    # بررسی حذف مهمان توسط مدیر
    def test_manager_can_delete_guest(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.delete(self.detail_url)
        self.assertEqual(response.status_code, status.HTTP_204_NO_CONTENT)
        self.assertFalse(Guest.objects.filter(id=self.guest.id).exists())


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