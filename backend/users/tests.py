
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User, MaintenanceSkill
from rest_framework_simplejwt.tokens import RefreshToken
from employees.models import Employee
from unittest.mock import patch

from django.contrib.admin.sites import AdminSite
from django.test import RequestFactory
from users.admin import CustomUserAdmin
from concurrent.futures import ThreadPoolExecutor
from threading import Barrier
from django.db import close_old_connections
from django.test import TransactionTestCase, skipUnlessDBFeature
from rest_framework.exceptions import ValidationError
from rest_framework.test import APIRequestFactory
from users.serializers import ChangePasswordSerializer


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

    # کاربر غیرفعال حتی با رمز عبور صحیح نباید بتواند وارد سیستم شود
    def test_inactive_user_cannot_login(self):
        self.reception.is_active = False
        self.reception.save(update_fields=["is_active"])

        response = self.client.post(
            reverse("token_obtain_pair"),
            {
                "username": self.reception.username,
                "password": self.password,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        self.assertNotIn("access", response.data)
        self.assertNotIn("refresh", response.data)

    # تست ۳: کاربر پذیرش نباید بتواند فهرست کاربران را مدیریت کند
    def test_user_management_requires_manager_role(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get("/api/users/")

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از ایجاد حساب کاربری توسط کاربر غیرمدیر
    def test_non_manager_cannot_create_user(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            "/api/users/",
            {
                "username": "unauthorized_user",
                "password": "TestPass123!",
                "role": User.Role.HOUSEKEEPING,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertFalse(
            User.objects.filter(username="unauthorized_user").exists()
        )

    # بررسی جلوگیری از ویرایش و حذف حساب کاربران دیگر توسط کاربر غیرمدیر
    def test_non_manager_cannot_update_or_delete_other_user(self):
        self.client.force_authenticate(user=self.reception)

        detail_url = f"/api/users/{self.manager.id}/"

        update_response = self.client.patch(
            detail_url,
            {"first_name": "Unauthorized"},
            format="json",
        )

        self.assertEqual(
            update_response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.manager.refresh_from_db()

        self.assertNotEqual(
            self.manager.first_name,
            "Unauthorized",
        )

        delete_response = self.client.delete(detail_url)

        self.assertEqual(
            delete_response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertTrue(
            User.objects.filter(pk=self.manager.pk).exists()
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

    # بررسی امکان ورود با رمز جدید و رد شدن رمز قبلی پس از تغییر رمز عبور
    def test_login_works_with_new_password_after_password_change(self):
        self.client.force_authenticate(user=self.reception)

        change_response = self.client.post(
            "/api/users/change-password/",
            {
                "current_password": self.password,
                "new_password": "NewSecure!2026",
                "confirm_password": "NewSecure!2026",
            },
            format="json",
        )

        self.assertEqual(
            change_response.status_code,
            status.HTTP_200_OK,
        )

        self.client.force_authenticate(user=None)

        old_password_response = self.client.post(
            "/api/token/",
            {
                "username": self.reception.username,
                "password": self.password,
            },
            format="json",
        )

        self.assertEqual(
            old_password_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        new_password_response = self.client.post(
            "/api/token/",
            {
                "username": self.reception.username,
                "password": "NewSecure!2026",
            },
            format="json",
        )

        self.assertEqual(
            new_password_response.status_code,
            status.HTTP_200_OK,
        )
        self.assertIn("access", new_password_response.data)
        self.assertIn("refresh", new_password_response.data)

    # تست: پس از تغییر رمز، Refresh Token قبلی باید باطل شود
    def test_change_password_blacklists_existing_refresh_tokens(self):
        refresh = RefreshToken.for_user(self.reception)
        old_refresh_token = str(refresh)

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

        refresh_response = self.client.post(
            reverse("token_refresh"),
            {"refresh": old_refresh_token},
            format="json",
        )

        self.assertEqual(
            refresh_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # بررسی Rollback تغییر رمز در صورت شکست Blacklist توکن
    def test_change_password_rolls_back_if_token_blacklisting_fails(self):
        refresh = RefreshToken.for_user(self.reception)

        self.client.force_authenticate(user=self.reception)

        with patch(
            "users.serializers.BlacklistedToken.objects.get_or_create",
            side_effect=RuntimeError("Blacklist operation failed."),
        ):
            with self.assertRaises(RuntimeError):
                self.client.post(
                    "/api/users/change-password/",
                    {
                        "current_password": self.password,
                        "new_password": "NewSecure!2026",
                        "confirm_password": "NewSecure!2026",
                    },
                    format="json",
                )

        self.reception.refresh_from_db()

        self.assertTrue(
            self.reception.check_password(self.password)
        )

        self.assertFalse(
            self.reception.check_password("NewSecure!2026")
        )

    # تست: Access Token قبلی پس از تغییر رمز نباید معتبر بماند
    def test_change_password_invalidates_existing_access_tokens(self):
        refresh = RefreshToken.for_user(self.reception)
        old_access_token = str(refresh.access_token)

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

        self.client.force_authenticate(user=None)

        profile_response = self.client.get(
            "/api/users/me/",
            HTTP_AUTHORIZATION=f"Bearer {old_access_token}",
        )

        self.assertEqual(
            profile_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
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

    # بررسی جلوگیری از تغییر نام کاربری توسط کاربر عادی
    def test_user_cannot_change_own_username(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.patch(
            "/api/users/me/",
            {"username": "new_reception_username"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reception.refresh_from_db()
        self.assertEqual(
            self.reception.username,
            "test_reception",
        )

    # بررسی جلوگیری از تغییر وضعیت فعال بودن توسط کاربر عادی
    def test_user_cannot_change_own_active_status(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.patch(
            "/api/users/me/",
            {"is_active": False},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.reception.refresh_from_db()
        self.assertTrue(self.reception.is_active)

    # بررسی امکان ویرایش نقش و اطلاعات کاربر توسط مدیر
    def test_manager_can_update_user_role_and_details(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            f"/api/users/{self.reception.id}/",
            {
                "first_name": "Updated",
                "role": User.Role.HOUSEKEEPING,
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        self.reception.refresh_from_db()

        self.assertEqual(self.reception.first_name, "Updated")
        self.assertEqual(
            self.reception.role,
            User.Role.HOUSEKEEPING,
        )

    # بررسی جلوگیری از حذف حساب کاربری متصل به کارمند توسط مدیر
    def test_manager_cannot_delete_employee_linked_user(self):
        employee_user = User.objects.create_user(
            username="linked_employee_user",
            password=self.password,
            role=User.Role.RECEPTION,
        )

        employee = Employee.objects.create(
            user=employee_user,
            first_name="Ali",
            last_name="Ahmadi",
            role=User.Role.RECEPTION,
            phone="09120000000",
            position="Receptionist",
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(
            f"/api/users/{employee_user.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        employee_user.refresh_from_db()
        employee.refresh_from_db()

        self.assertTrue(
            User.objects.filter(pk=employee_user.pk).exists()
        )
        self.assertEqual(employee.user, employee_user)

    # بررسی امکان حذف حساب کاربری مستقل توسط مدیر
    def test_manager_can_delete_user_without_employee_profile(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(
            f"/api/users/{self.reception.id}/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )

        self.assertFalse(
            User.objects.filter(pk=self.reception.pk).exists()
        )

    # بررسی جلوگیری از تغییر نقش حساب کاربری متصل به کارمند
    def test_manager_cannot_change_linked_employee_user_role(self):
        employee_user = User.objects.create_user(
            username="role_protected_employee",
            password=self.password,
            role=User.Role.RECEPTION,
        )

        Employee.objects.create(
            user=employee_user,
            first_name="Ali",
            last_name="Ahmadi",
            role=User.Role.RECEPTION,
            phone="09121111111",
            position="Receptionist",
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            f"/api/users/{employee_user.id}/",
            {"role": User.Role.INVENTORY},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        employee_user.refresh_from_db()

        self.assertEqual(
            employee_user.role,
            User.Role.RECEPTION,
        )

    # بررسی جلوگیری از تغییر مستقیم وضعیت حساب کاربری متصل به کارمند
    def test_manager_cannot_change_linked_employee_user_status(self):
        employee_user = User.objects.create_user(
            username="status_protected_employee",
            password=self.password,
            role=User.Role.RECEPTION,
        )

        employee = Employee.objects.create(
            user=employee_user,
            first_name="Sara",
            last_name="Ahmadi",
            role=User.Role.RECEPTION,
            phone="09122222222",
            position="Receptionist",
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            f"/api/users/{employee_user.id}/",
            {"is_active": False},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        employee_user.refresh_from_db()
        employee.refresh_from_db()

        self.assertTrue(employee_user.is_active)
        self.assertTrue(employee.is_active)

    # تست: خروج کاربر باید Refresh Token را باطل کند
    def test_logout_blacklists_refresh_token(self):
        self.client.force_authenticate(user=self.manager)

        refresh = RefreshToken.for_user(self.manager)

        response = self.client.post(
            "/api/users/logout/",
            {"refresh": str(refresh)},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_205_RESET_CONTENT,
        )

        refresh_response = self.client.post(
            reverse("token_refresh"),
            {"refresh": str(refresh)},
            format="json",
        )

        self.assertEqual(
            refresh_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # تست: چرخش Refresh Token باید توکن قبلی را باطل کند
    # و توکن جدید باید قابل استفاده باقی بماند
    def test_refresh_token_rotation_blacklists_old_token(self):
        refresh = RefreshToken.for_user(self.manager)
        old_refresh_token = str(refresh)

        # مرحله اول: تمدید با Refresh Token اولیه
        first_response = self.client.post(
            reverse("token_refresh"),
            {"refresh": old_refresh_token},
            format="json",
        )

        self.assertEqual(
            first_response.status_code,
            status.HTTP_200_OK,
        )

        self.assertIn("access", first_response.data)
        self.assertIn("refresh", first_response.data)

        new_refresh_token = first_response.data["refresh"]

        # توکن جدید باید با توکن قبلی متفاوت باشد
        self.assertNotEqual(
            old_refresh_token,
            new_refresh_token,
        )

        # مرحله دوم: توکن قبلی نباید دوباره قابل استفاده باشد
        old_token_response = self.client.post(
            reverse("token_refresh"),
            {"refresh": old_refresh_token},
            format="json",
        )

        self.assertEqual(
            old_token_response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # مرحله سوم: توکن جدید باید همچنان معتبر باشد
        new_token_response = self.client.post(
            reverse("token_refresh"),
            {"refresh": new_refresh_token},
            format="json",
        )

        self.assertEqual(
            new_token_response.status_code,
            status.HTTP_200_OK,
        )

        self.assertIn("access", new_token_response.data)
        self.assertIn("refresh", new_token_response.data)

    # تست: خروج بدون ارسال Refresh Token باید رد شود
    def test_logout_rejects_missing_refresh_token(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            "/api/users/logout/",
            {},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست: خروج با Refresh Token نامعتبر باید رد شود
    def test_logout_rejects_invalid_refresh_token(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            "/api/users/logout/",
            {"refresh": "invalid-token"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست: خروج بدون احراز هویت باید رد شود
    def test_logout_requires_authentication(self):
        response = self.client.post(
            "/api/users/logout/",
            {"refresh": "invalid-token"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # تست: کاربر نباید بتواند Refresh Token کاربر دیگری را باطل کند
    def test_logout_cannot_blacklist_another_users_refresh_token(self):
        self.client.force_authenticate(user=self.manager)

        other_refresh = RefreshToken.for_user(self.reception)

        response = self.client.post(
            "/api/users/logout/",
            {"refresh": str(other_refresh)},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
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

        # بررسی فقط‌خواندنی بودن API مهارت‌ها و کارکنان قابل ارجاع
    def test_maintenance_skills_and_assignees_are_read_only(self):
        self.client.force_authenticate(user=self.manager)

        skill_url = (
            f"/api/users/maintenance-skills/{self.skill.id}/"
        )

        # ایجاد مهارت جدید نباید مجاز باشد
        create_skill_response = self.client.post(
            "/api/users/maintenance-skills/",
            {
                "name": "New Skill",
                "description": "New description",
            },
            format="json",
        )

        self.assertEqual(
            create_skill_response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # ویرایش مهارت نباید مجاز باشد
        update_skill_response = self.client.patch(
            skill_url,
            {"name": "Updated Skill"},
            format="json",
        )

        self.assertEqual(
            update_skill_response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # حذف مهارت نباید مجاز باشد
        delete_skill_response = self.client.delete(skill_url)

        self.assertEqual(
            delete_skill_response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # ایجاد مستقیم کارمند قابل ارجاع نیز نباید مجاز باشد
        create_assignee_response = self.client.post(
            "/api/users/task-assignees/",
            {
                "username": "new_assignee",
                "role": User.Role.HOUSEKEEPING,
            },
            format="json",
        )

        self.assertEqual(
            create_assignee_response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی مرتب‌سازی مهارت‌های تعمیرات بر اساس نام
    def test_maintenance_skills_are_ordered_by_name(self):
        MaintenanceSkill.objects.create(name="Zoology")
        MaintenanceSkill.objects.create(name="Accounting")
        MaintenanceSkill.objects.create(name="Electrical Repair")

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            "/api/users/maintenance-skills/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        skills = (
            response.data["results"]
            if isinstance(response.data, dict) and "results" in response.data
            else response.data
        )

        names = [skill["name"] for skill in skills]

        self.assertEqual(names, sorted(names))

    # بررسی مرتب‌سازی کارکنان قابل ارجاع بر اساس نام و نام کاربری
    def test_task_assignees_are_ordered_by_name_and_username(self):
        alpha_employee = User.objects.create_user(
            username="alpha_employee",
            password="TestPass!2026",
            first_name="Alice",
            last_name="Smith",
            role=User.Role.HOUSEKEEPING,
        )

        zulu_employee = User.objects.create_user(
            username="zulu_employee",
            password="TestPass!2026",
            first_name="Zoe",
            last_name="Smith",
            role=User.Role.HOUSEKEEPING,
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            "/api/users/task-assignees/"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        users = (
            response.data["results"]
            if isinstance(response.data, dict) and "results" in response.data
            else response.data
        )

        usernames = [user["username"] for user in users]

        self.assertLess(
            usernames.index(alpha_employee.username),
            usernames.index(zulu_employee.username),
        )

    # بررسی بازگرداندن فهرست خالی برای شناسه مهارت معتبر اما ناموجود
    def test_nonexistent_skill_id_returns_empty_assignee_list(self):
        self.client.force_authenticate(user=self.manager)

        nonexistent_skill_id = self.skill.id + 10000

        response = self.client.get(
            f"/api/users/task-assignees/?skill={nonexistent_skill_id}"
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

        users = (
            response.data["results"]
            if isinstance(response.data, dict) and "results" in response.data
            else response.data
        )

        self.assertEqual(len(users), 0)

class UserAdminDeletionTests(APITestCase):

    def setUp(self):
        # ساخت مدیر برای شبیه‌سازی درخواست‌های پنل مدیریت
        self.admin_user = User.objects.create_superuser(
            username="user_admin",
            password="TestPass123!",
            email="user_admin@example.com",
        )

        self.request = RequestFactory().get("/admin/users/user/")
        self.request.user = self.admin_user

        self.user_admin = CustomUserAdmin(User, AdminSite())

        # ساخت حساب کاربری مستقل
        self.independent_user = User.objects.create_user(
            username="independent_user",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        # ساخت حساب کاربری متصل به پروفایل کارمند
        self.employee_user = User.objects.create_user(
            username="employee_user",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        Employee.objects.create(
            user=self.employee_user,
            phone="09121111111",
            position="Receptionist",
        )

    def test_linked_employee_user_cannot_be_deleted(self):
        # بررسی ممنوع بودن حذف حساب متصل به پروفایل کارمند
        self.assertFalse(
            self.user_admin.has_delete_permission(
                self.request,
                self.employee_user,
            )
        )

    def test_independent_user_can_be_deleted(self):
        # بررسی حفظ امکان حذف حساب کاربری مستقل
        self.assertTrue(
            self.user_admin.has_delete_permission(
                self.request,
                self.independent_user,
            )
        )

    def test_bulk_user_deletion_action_is_unavailable(self):
        # بررسی غیرفعال بودن حذف گروهی کاربران
        actions = self.user_admin.get_actions(self.request)

        self.assertNotIn("delete_selected", actions)

# =========================================================
# تست هم‌زمانی تغییر رمز عبور کاربران
# =========================================================
@skipUnlessDBFeature("has_select_for_update")
class ChangePasswordConcurrencyTests(TransactionTestCase):

    def setUp(self):
        # ساخت کاربر آزمایشی برای بررسی درخواست‌های هم‌زمان تغییر رمز
        self.current_password = "TestPass!2026"

        self.user = User.objects.create_user(
            username="concurrent_password_user",
            password=self.current_password,
            role=User.Role.RECEPTION,
        )

        self.request_factory = APIRequestFactory()

    def test_only_one_concurrent_password_change_succeeds(self):
        # دو درخواست باید ابتدا اعتبارسنجی را انجام دهند و سپس هم‌زمان ذخیره کنند.
        barrier = Barrier(2)

        new_passwords = [
            "FirstNewSecure!2026",
            "SecondNewSecure!2026",
        ]

        def change_password(new_password):
            # هر Thread باید اتصال مستقل به دیتابیس داشته باشد.
            close_old_connections()

            try:
                user = User.objects.get(pk=self.user.pk)

                request = self.request_factory.post(
                    "/api/users/change-password/",
                    {},
                    format="json",
                )
                request.user = user

                serializer = ChangePasswordSerializer(
                    data={
                        "current_password": self.current_password,
                        "new_password": new_password,
                        "confirm_password": new_password,
                    },
                    context={"request": request},
                )

                serializer.is_valid(raise_exception=True)

                # هر دو درخواست پس از اعتبارسنجی اولیه به این نقطه می‌رسند.
                barrier.wait(timeout=15)

                try:
                    serializer.save()
                    return "success"

                except ValidationError:
                    # درخواست دوم باید پس از گرفتن قفل، رمز قدیمی را نامعتبر تشخیص دهد.
                    return "rejected"

            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(change_password, password)
                for password in new_passwords
            ]

            results = [
                future.result(timeout=30)
                for future in futures
            ]

        # دقیقاً یکی از درخواست‌ها باید موفق شود.
        self.assertEqual(results.count("success"), 1)
        self.assertEqual(results.count("rejected"), 1)

        # رمز نهایی باید فقط یکی از دو رمز جدید باشد.
        self.user.refresh_from_db()

        self.assertEqual(
            sum(
                self.user.check_password(password)
                for password in new_passwords
            ),
            1,
        )
