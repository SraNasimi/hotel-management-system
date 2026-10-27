
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User, MaintenanceSkill


# =========================================================
# تست‌های احراز هویت و مدیریت کاربران (Users)
# =========================================================
class UserAuthenticationTests(APITestCase):

    def setUp(self):
        # ساخت کاربر مدیر و کاربر پذیرش برای استفاده در تست‌ها
        self.password = "TestPass!2026"

        self.manager = User.objects.create_user(
            username="test_manager",
            password=self.password,
            role=User.Role.MANAGER,
        )

        self.reception = User.objects.create_user(
            username="test_reception",
            password=self.password,
            role=User.Role.RECEPTION,
        )

    # تست ۱: ورود موفق باید توکن‌های دسترسی و تمدید را برگرداند
    def test_login_success_returns_tokens_and_user_role(self):
        response = self.client.post(
            reverse("token_obtain_pair"),
            {
                "username": self.manager.username,
                "password": self.password,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("access", response.data)
        self.assertIn("refresh", response.data)

        # بررسی امکان استفاده از توکن برای مشاهده پروفایل
        access_response = self.client.get(
            "/api/users/me/",
            HTTP_AUTHORIZATION=f"Bearer {response.data['access']}",
        )

        self.assertEqual(
            access_response.status_code,
            status.HTTP_200_OK,
        )
        self.assertEqual(
            access_response.data["role"],
            User.Role.MANAGER,
        )

    # تست ۲: ورود با رمز عبور اشتباه باید رد شود
    def test_login_with_wrong_password_fails(self):
        response = self.client.post(
            reverse("token_obtain_pair"),
            {
                "username": self.manager.username,
                "password": "WrongPassword!2026",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # تست ۳: کاربر پذیرش نباید بتواند فهرست کاربران را مدیریت کند
    def test_user_management_requires_manager_role(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get("/api/users/")

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست ۴: مدیر باید بتواند فهرست کاربران را مشاهده کند
    def test_manager_can_list_users(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get("/api/users/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        # پشتیبانی از پاسخ صفحه‌بندی‌شده و فهرست معمولی
        if isinstance(response.data, dict) and "results" in response.data:
            users = response.data["results"]
        else:
            users = response.data

        self.assertGreaterEqual(len(users), 2)

    # تست ۵: مشاهده پروفایل بدون احراز هویت باید رد شود
    def test_me_requires_authentication(self):
        response = self.client.get("/api/users/me/")

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # تست ۶: کاربر باید بتواند پروفایل خودش را مشاهده کند
    def test_user_can_view_own_profile(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get("/api/users/me/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(
            response.data["username"],
            self.reception.username,
        )
        self.assertEqual(
            response.data["role"],
            User.Role.RECEPTION,
        )

    # تست ۷: کاربر باید بتواند نام خودش را ویرایش کند
    def test_user_can_update_own_first_name(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.patch(
            "/api/users/me/",
            {"first_name": "Test"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reception.refresh_from_db()
        self.assertEqual(self.reception.first_name, "Test")

    # تست ۸: کاربر نباید بتواند نقش خودش را به مدیر تغییر دهد
    def test_user_cannot_change_own_role(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.patch(
            "/api/users/me/",
            {"role": User.Role.MANAGER},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reception.refresh_from_db()
        self.assertEqual(
            self.reception.role,
            User.Role.RECEPTION,
        )

    # تست ۹: تغییر رمز عبور با اطلاعات صحیح باید موفق باشد
    def test_change_password_success(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            "/api/users/change-password/",
            {
                "current_password": self.password,
                "new_password": "NewSecure!2026",
                "confirm_password": "NewSecure!2026",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reception.refresh_from_db()
        self.assertTrue(
            self.reception.check_password("NewSecure!2026")
        )

    # تست ۱۰: تغییر رمز با رمز فعلی اشتباه باید رد شود
    def test_change_password_rejects_wrong_current_password(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            "/api/users/change-password/",
            {
                "current_password": "WrongPassword!2026",
                "new_password": "NewSecure!2026",
                "confirm_password": "NewSecure!2026",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reception.refresh_from_db()
        self.assertTrue(
            self.reception.check_password(self.password)
        )

    # تست ۱۱: ناهماهنگی رمز جدید و تأیید آن باید رد شود
    def test_change_password_rejects_mismatched_confirmation(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            "/api/users/change-password/",
            {
                "current_password": self.password,
                "new_password": "NewSecure!2026",
                "confirm_password": "DifferentSecure!2026",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reception.refresh_from_db()
        self.assertTrue(
            self.reception.check_password(self.password)
        )


# =========================================================
# تست‌های مهارت تعمیرات و کاربران قابل ارجاع به وظایف
# =========================================================
class MaintenanceSkillAndAssigneeTests(APITestCase):

    def setUp(self):
        # ساخت کاربران با نقش‌های مختلف برای آزمایش سطح دسترسی
        self.manager = User.objects.create_user(
            username="skill_manager",
            password="TestPass!2026",
            role=User.Role.MANAGER,
        )

        self.reception = User.objects.create_user(
            username="skill_reception",
            password="TestPass!2026",
            role=User.Role.RECEPTION,
        )

        self.maintenance = User.objects.create_user(
            username="skill_maintenance",
            password="TestPass!2026",
            role=User.Role.MAINTENANCE,
        )

        self.housekeeping = User.objects.create_user(
            username="skill_housekeeping",
            password="TestPass!2026",
            role=User.Role.HOUSEKEEPING,
        )

        # کارمند غیرفعال نباید در فهرست ارجاع وظایف نمایش داده شود
        self.inactive_maintenance = User.objects.create_user(
            username="inactive_maintenance",
            password="TestPass!2026",
            role=User.Role.MAINTENANCE,
            is_active=False,
        )

        # ساخت مهارت و اختصاص آن به کارمند تعمیرات
        self.skill = MaintenanceSkill.objects.create(
            name="Electrical",
            description="Electrical repairs",
        )

        self.maintenance.maintenance_skills.add(self.skill)

    # تست ۱۲: کاربر واردشده باید فهرست مهارت‌های تعمیرات را ببیند
    def test_authenticated_user_can_list_maintenance_skills(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get("/api/users/maintenance-skills/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست ۱۳: مشاهده مهارت‌ها بدون ورود باید رد شود
    def test_unauthenticated_user_cannot_list_maintenance_skills(self):
        response = self.client.get("/api/users/maintenance-skills/")

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # تست ۱۴: مدیر باید بتواند کاربران قابل ارجاع به وظایف را ببیند
    def test_manager_can_list_task_assignees(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get("/api/users/task-assignees/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست ۱۵: پذیرش نیز باید بتواند کاربران قابل ارجاع را ببیند
    def test_reception_can_list_task_assignees(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get("/api/users/task-assignees/")

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # تست ۱۶: کارمند تعمیرات نباید به فهرست ارجاع وظایف دسترسی داشته باشد
    def test_other_roles_cannot_list_task_assignees(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get("/api/users/task-assignees/")

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست ۱۷: کاربران غیرفعال نباید در فهرست ارجاع وظایف باشند
    def test_task_assignees_exclude_inactive_users(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get("/api/users/task-assignees/")

        # پاسخ ممکن است صفحه‌بندی‌شده باشد
        users = (
            response.data["results"]
            if isinstance(response.data, dict) and "results" in response.data
            else response.data
        )

        usernames = [user["username"] for user in users]

        self.assertNotIn("inactive_maintenance", usernames)

    # تست ۱۸: فیلتر مهارت باید فقط کارکنان تعمیرات دارای آن مهارت را برگرداند
    def test_skill_filter_returns_matching_maintenance_staff(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            f"/api/users/task-assignees/?skill={self.skill.id}"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        users = (
            response.data["results"]
            if isinstance(response.data, dict) and "results" in response.data
            else response.data
        )

        usernames = [user["username"] for user in users]

        self.assertIn("skill_maintenance", usernames)
        self.assertNotIn("skill_housekeeping", usernames)

    # تست ۱۹: شناسه مهارت نامعتبر باید فهرست خالی برگرداند
    def test_invalid_skill_filter_returns_empty_list(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            "/api/users/task-assignees/?skill=invalid"
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        users = (
            response.data["results"]
            if isinstance(response.data, dict) and "results" in response.data
            else response.data
        )

        self.assertEqual(len(users), 0)
