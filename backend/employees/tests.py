
from datetime import date

from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from users.models import User
from employees.models import Employee
from django.core.cache import cache
from unittest.mock import patch
import threading

from django.test import TransactionTestCase
from django.db import close_old_connections
from rest_framework.test import APIClient
from django.db.models.deletion import ProtectedError

from django.contrib.admin.sites import AdminSite
from django.test import RequestFactory
from employees.admin import EmployeeAdmin

class EmployeeModelTests(TestCase):

    def setUp(self):
        self.employee = Employee.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            role=User.Role.RECEPTION,
            phone="09120000000",
            position="Receptionist",
        )

    # بررسی تولید خودکار کد فعال‌سازی برای کارمندی که حساب کاربری ندارد
    def test_activation_code_generated_without_user(self):
        self.assertIsNotNone(self.employee.activation_code)
        self.assertTrue(self.employee.activation_code)

    # بررسی یکتا بودن کدهای فعال‌سازی کارمندان
    def test_activation_codes_are_unique(self):
        second_employee = Employee.objects.create(
            first_name="Sara",
            last_name="Ahmadi",
            role=User.Role.INVENTORY,
            phone="09121111111",
            position="Inventory Staff",
        )

        self.assertNotEqual(
            self.employee.activation_code,
            second_employee.activation_code,
        )

    # بررسی نمایش نام کامل و سمت کارمند
    def test_string_representation_with_name(self):
        self.assertEqual(
            str(self.employee),
            "Ali Ahmadi - Receptionist",
        )

    # بررسی نمایش نام حساب کاربری وقتی نام‌های پروفایل خالی هستند
    def test_string_representation_uses_user_name(self):
        user = User.objects.create_user(
            username="employee_user",
            password="TestPass123!",
            first_name="Reza",
            last_name="Karimi",
            role=User.Role.RECEPTION,
        )
        employee = Employee.objects.create(
            user=user,
            phone="09122222222",
            position="Receptionist",
        )

        self.assertEqual(
            str(employee),
            "Reza Karimi - Receptionist",
        )

    # بررسی نمایش شناسه کارمند جدید وقتی نامی وجود ندارد
    def test_string_representation_without_name(self):
        employee = Employee.objects.create(
            phone="09123333333",
            position="Technician",
        )

        self.assertEqual(
            str(employee),
            f"Employee #{employee.pk} - Technician",
        )

    # بررسی امکان ذخیره اطلاعات تکمیلی کارمند
    def test_optional_employee_fields(self):
        self.employee.department = "Front Office"
        self.employee.national_id = "1234567890"
        self.employee.hire_date = date(2025, 1, 15)
        self.employee.salary = 25000000
        self.employee.notes = "Test note"
        self.employee.save()

        self.employee.refresh_from_db()

        self.assertEqual(self.employee.department, "Front Office")
        self.assertEqual(self.employee.national_id, "1234567890")
        self.assertEqual(self.employee.hire_date, date(2025, 1, 15))
        self.assertEqual(self.employee.salary, 25000000)
        self.assertEqual(self.employee.notes, "Test note")

    # بررسی ارتباط یک‌به‌یک حساب کاربری با پروفایل کارمند
    def test_employee_user_relationship(self):
        user = User.objects.create_user(
            username="linked_employee",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        employee = Employee.objects.create(
            user=user,
            phone="09124444444",
            position="Receptionist",
        )

        self.assertEqual(employee.user, user)
        self.assertEqual(user.employee_profile, employee)

    # بررسی جلوگیری از حذف حساب کاربری متصل به پروفایل کارمند
    def test_deleting_user_preserves_employee_profile(self):
        user = User.objects.create_user(
            username="linked_employee2",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        employee = Employee.objects.create(
            user=user,
            phone="09125555555",
            position="Receptionist",
        )

        with self.assertRaises(ProtectedError):
            user.delete()

        employee.refresh_from_db()

        self.assertTrue(User.objects.filter(pk=user.pk).exists())
        self.assertEqual(employee.user, user)


class EmployeeAPITests(TestCase):

    def setUp(self):
        cache.clear()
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

        self.employee = Employee.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            role=User.Role.RECEPTION,
            phone="09120000000",
            position="Receptionist",
        )

        self.list_url = reverse("employee-list")
        self.detail_url = reverse(
            "employee-detail",
            kwargs={"pk": self.employee.pk},
        )
        self.activation_url = reverse("employee-activation")
        self.toggle_status_url = reverse(
            "employee-toggle-status",
            kwargs={"pk": self.employee.pk},
        )
        
    # بررسی جلوگیری از مشاهده فهرست کارمندان توسط کاربر ناشناس
    def test_anonymous_user_cannot_list_employees(self):
        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی محدود بودن فهرست کارمندان به مدیر
    def test_non_manager_cannot_list_employees(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(self.list_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان مشاهده فهرست کارمندان توسط مدیر
    def test_manager_can_list_employees(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.list_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی امکان ثبت کارمند توسط مدیر
    def test_manager_can_create_employee(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "first_name": "Sara",
                "last_name": "Karimi",
                "role": User.Role.INVENTORY,
                "phone": "09126666666",
                "position": "Inventory Staff",
                "department": "Inventory",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        employee = Employee.objects.get(phone="09126666666")
        self.assertIsNone(employee.user)
        self.assertTrue(employee.activation_code)
        self.assertEqual(employee.role, User.Role.INVENTORY)

    # بررسی رد شماره تلفن با فرمت نامعتبر در API
    def test_manager_cannot_create_employee_with_invalid_phone(self):
        self.client.force_authenticate(user=self.manager)

        invalid_phones = [
            "0912000000",      # 10 رقم
            "091200000000",    # 12 رقم
            "09120abc000",     # حروف
            "09120 00000",     # فاصله
            "+989120000000",   # علامت و طول نامعتبر
            " 09120000000 ",  # فاصله در ابتدا و انتهای شماره
            "09120000000 ",   # فاصله در انتهای شماره
        ]

        for phone in invalid_phones:
            with self.subTest(phone=phone):
                response = self.client.post(
                    self.list_url,
                    {
                        "first_name": "Test",
                        "last_name": "Employee",
                        "role": User.Role.INVENTORY,
                        "phone": phone,
                        "position": "Staff",
                    },
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        # اطمینان از اینکه هیچ کارمند نامعتبری ایجاد نشده
        self.assertEqual(Employee.objects.count(), 1)

    # بررسی رد کد ملی با فرمت نامعتبر در API
    def test_manager_cannot_create_employee_with_invalid_national_id(self):
        self.client.force_authenticate(user=self.manager)

        invalid_national_ids = [
            "123456789",       # 9 رقم
            "12345678901",    # 11 رقم
            "12345abc90",     # حروف
            "12345 67890",    # فاصله
            " 1234567890 ",  # فاصله در ابتدا و انتهای کد ملی
            "1234567890 ",   # فاصله در انتهای کد ملی
        ]

        for national_id in invalid_national_ids:
            with self.subTest(national_id=national_id):
                response = self.client.post(
                    self.list_url,
                    {
                        "first_name": "Test",
                        "last_name": "Employee",
                        "role": User.Role.INVENTORY,
                        "phone": "09126666666",
                        "national_id": national_id,
                        "position": "Staff",
                    },
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        # اطمینان از اینکه هیچ کارمند نامعتبری ایجاد نشده
        self.assertEqual(Employee.objects.count(), 1)

    # بررسی پذیرش کد ملی معتبر و کد ملی اختیاری خالی
    def test_manager_can_create_employee_with_valid_or_empty_national_id(self):
        self.client.force_authenticate(user=self.manager)

        valid_response = self.client.post(
            self.list_url,
            {
                "first_name": "Sara",
                "last_name": "Karimi",
                "role": User.Role.INVENTORY,
                "phone": "09126666666",
                "national_id": "1234567890",
                "position": "Staff",
            },
            format="json",
        )

        self.assertEqual(
            valid_response.status_code,
            status.HTTP_201_CREATED,
        )

        employee = Employee.objects.get(phone="09126666666")
        self.assertEqual(employee.national_id, "1234567890")

        empty_response = self.client.post(
            self.list_url,
            {
                "first_name": "Reza",
                "last_name": "Karimi",
                "role": User.Role.HOUSEKEEPING,
                "phone": "09127777777",
                "national_id": "",
                "position": "Staff",
            },
            format="json",
        )

        self.assertEqual(
            empty_response.status_code,
            status.HTTP_201_CREATED,
        )

        employee = Employee.objects.get(phone="09127777777")
        self.assertEqual(employee.national_id, "")

    # بررسی جلوگیری از ثبت کارمند بدون انتخاب نقش
    def test_manager_cannot_create_employee_without_role(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "first_name": "Sara",
                "last_name": "Karimi",
                "phone": "09127777777",
                "position": "Staff",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(
            Employee.objects.filter(phone="09127777777").exists()
        )

    # بررسی جلوگیری از ثبت کارمند با نقش نامعتبر
    def test_manager_cannot_create_employee_with_invalid_role(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.list_url,
            {
                "first_name": "Sara",
                "last_name": "Karimi",
                "role": "INVALID_ROLE",
                "phone": "09128888888",
                "position": "Staff",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از ایجاد کارمند توسط کاربر غیرمدیر
    def test_non_manager_cannot_create_employee(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            self.list_url,
            {
                "first_name": "Sara",
                "last_name": "Karimi",
                "role": User.Role.INVENTORY,
                "phone": "09129999999",
                "position": "Staff",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی امکان مشاهده جزئیات کارمند توسط مدیر
    def test_manager_can_retrieve_employee(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["id"], self.employee.id)

    # بررسی امکان ویرایش اطلاعات کارمند توسط مدیر
    def test_manager_can_update_employee(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"position": "Senior Receptionist"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.employee.refresh_from_db()
        self.assertEqual(
            self.employee.position,
            "Senior Receptionist",
        )

        # بررسی جلوگیری از تغییر نقش کارمند پس از فعال‌سازی حساب
    def test_manager_cannot_change_role_after_account_activation(self):
        user = User.objects.create_user(
            username="activated_employee",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        self.employee.user = user
        self.employee.save(update_fields=["user"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"role": User.Role.INVENTORY},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.employee.refresh_from_db()
        user.refresh_from_db()

        self.assertEqual(self.employee.role, User.Role.RECEPTION)
        self.assertEqual(user.role, User.Role.RECEPTION)

    # بررسی جلوگیری از تغییر مستقیم وضعیت کارمند از طریق API ویرایش
    def test_manager_cannot_change_employee_status_directly(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"is_active": False},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.employee.refresh_from_db()
        self.assertTrue(self.employee.is_active)

    # بررسی جلوگیری از اتصال حساب کاربری دیگر به پروفایل کارمند
    def test_manager_cannot_change_employee_linked_user(self):
        first_user = User.objects.create_user(
            username="first_employee",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        second_user = User.objects.create_user(
            username="second_employee",
            password="TestPass123!",
            role=User.Role.INVENTORY,
        )

        self.employee.user = first_user
        self.employee.save(update_fields=["user"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"user": second_user.id},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.employee.refresh_from_db()
        self.assertEqual(self.employee.user, first_user)

    # بررسی جلوگیری از تغییر مستقیم کد فعال‌سازی از طریق API
    def test_manager_cannot_change_activation_code(self):
        original_code = self.employee.activation_code

        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            self.detail_url,
            {"activation_code": "forged-activation-code"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.employee.refresh_from_db()

        self.assertEqual(
            self.employee.activation_code,
            original_code,
        )

    # بررسی جلوگیری از حذف دائمی پروفایل کارمند توسط مدیر
    def test_manager_cannot_delete_employee(self):
        user = User.objects.create_user(
            username="protected_employee",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        self.employee.user = user
        self.employee.save(update_fields=["user"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        self.employee.refresh_from_db()
        user.refresh_from_db()

        self.assertTrue(
            Employee.objects.filter(pk=self.employee.pk).exists()
        )
        self.assertTrue(
            User.objects.filter(pk=user.pk).exists()
        )
        self.assertEqual(self.employee.user, user)

    # بررسی امکان غیرفعال کردن کارمند توسط مدیر
    def test_manager_can_deactivate_employee(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.toggle_status_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.employee.refresh_from_db()
        self.assertFalse(self.employee.is_active)
        self.assertFalse(response.data["is_active"])

    # بررسی امکان فعال کردن دوباره کارمند توسط مدیر
    def test_manager_can_reactivate_employee(self):
        self.employee.is_active = False
        self.employee.save(update_fields=["is_active"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.toggle_status_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.employee.refresh_from_db()
        self.assertTrue(self.employee.is_active)
        self.assertTrue(response.data["is_active"])

    # بررسی جلوگیری از غیرفعال کردن پروفایل کارمندی متصل به حساب خود مدیر
    def test_manager_cannot_deactivate_own_employee_account(self):
        self_employee = Employee.objects.create(
            user=self.manager,
            first_name="Manager",
            last_name="User",
            role=User.Role.MANAGER,
            phone="09123334444",
            position="Hotel Manager",
        )

        self_url = reverse(
            "employee-toggle-status",
            kwargs={"pk": self_employee.pk},
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self_employee.refresh_from_db()
        self.manager.refresh_from_db()

        self.assertTrue(self_employee.is_active)
        self.assertTrue(self.manager.is_active)

    # بررسی فعال شدن هم‌زمان پروفایل و حساب کاربری کارمند
    def test_manager_can_reactivate_linked_employee_account(self):
        user = User.objects.create_user(
            username="reactivated_employee",
            password="TestPass123!",
            role=User.Role.RECEPTION,
            is_active=False,
        )

        self.employee.user = user
        self.employee.is_active = False
        self.employee.save(update_fields=["user", "is_active"])

        self.client.force_authenticate(user=self.manager)

        response = self.client.post(self.toggle_status_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.employee.refresh_from_db()
        user.refresh_from_db()

        self.assertTrue(self.employee.is_active)
        self.assertTrue(user.is_active)
        self.assertTrue(response.data["is_active"])

    # بررسی همگام شدن وضعیت حساب کاربری با وضعیت پروفایل کارمند
    def test_toggle_status_updates_linked_user(self):
        user = User.objects.create_user(
            username="linked_employee",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )
        self.employee.user = user
        self.employee.save(update_fields=["user"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(self.toggle_status_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        user.refresh_from_db()
        self.employee.refresh_from_db()

        self.assertFalse(user.is_active)
        self.assertFalse(self.employee.is_active)

    # بررسی جلوگیری از تغییر وضعیت کارمند توسط کاربر غیرمدیر
    def test_non_manager_cannot_toggle_employee_status(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(self.toggle_status_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از فعال‌سازی حساب با کد نامعتبر
    def test_activation_fails_with_invalid_code(self):
        response = self.client.post(
            self.activation_url,
            {
                "activation_code": "invalid-code",
                "username": "new_employee",
                "password": "StrongPass!983",
                "confirm_password": "StrongPass!983",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از فعال‌سازی حساب کارمند غیرفعال
    def test_activation_fails_for_inactive_employee(self):
        self.employee.is_active = False
        self.employee.save(update_fields=["is_active"])

        response = self.client.post(
            self.activation_url,
            {
                "activation_code": self.employee.activation_code,
                "username": "inactive_employee",
                "password": "StrongPass!983",
                "confirm_password": "StrongPass!983",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(
            User.objects.filter(username="inactive_employee").exists()
        )

    # بررسی جلوگیری از فعال‌سازی با رمزهای عبور متفاوت
    def test_activation_fails_when_passwords_do_not_match(self):
        response = self.client.post(
            self.activation_url,
            {
                "activation_code": self.employee.activation_code,
                "username": "new_employee",
                "password": "StrongPass!983",
                "confirm_password": "DifferentPass!983",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از استفاده مجدد از نام کاربری موجود
    def test_activation_fails_when_username_already_exists(self):
        User.objects.create_user(
            username="existing_user",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        response = self.client.post(
            self.activation_url,
            {
                "activation_code": self.employee.activation_code,
                "username": "existing_user",
                "password": "StrongPass!983",
                "confirm_password": "StrongPass!983",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی فعال‌سازی موفق حساب و اتصال آن به پروفایل کارمند
    def test_employee_account_activation_success(self):
        response = self.client.post(
            self.activation_url,
            {
                "activation_code": self.employee.activation_code,
                "username": "ali_ahmadi",
                "email": "ali@example.com",
                "password": "StrongPass!983",
                "confirm_password": "StrongPass!983",
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(response.data["username"], "ali_ahmadi")
        self.assertEqual(response.data["role"], User.Role.RECEPTION)

        user = User.objects.get(username="ali_ahmadi")
        self.employee.refresh_from_db()

        self.assertEqual(self.employee.user, user)
        self.assertIsNone(self.employee.activation_code)
        self.assertEqual(user.first_name, "Ali")
        self.assertEqual(user.last_name, "Ahmadi")
        self.assertTrue(user.check_password("StrongPass!983"))

    # بررسی جلوگیری از استفاده مجدد از کد فعال‌سازی مصرف‌شده
    def test_activation_code_cannot_be_reused(self):
        payload = {
            "activation_code": self.employee.activation_code,
            "username": "first_activation",
            "password": "StrongPass!983",
            "confirm_password": "StrongPass!983",
        }

        first_response = self.client.post(
            self.activation_url,
            payload,
            format="json",
        )

        self.assertEqual(
            first_response.status_code,
            status.HTTP_201_CREATED,
        )

        payload["username"] = "second_activation"

        second_response = self.client.post(
            self.activation_url,
            payload,
            format="json",
        )

        self.assertEqual(
            second_response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از فعال‌سازی حساب بدون رمز عبور قوی
    def test_activation_fails_with_weak_password(self):
        response = self.client.post(
            self.activation_url,
            {
                "activation_code": self.employee.activation_code,
                "username": "weak_password_user",
                "password": "123",
                "confirm_password": "123",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی محدودیت پنج درخواست فعال‌سازی حساب در هر ساعت
    def test_employee_activation_rate_limit(self):
        payload = {
            "activation_code": "invalid-code",
            "username": "rate_limit_user",
            "password": "StrongPass!983",
            "confirm_password": "StrongPass!983",
        }

        # پنج درخواست اول باید به اعتبارسنجی برسند و به دلیل کد نامعتبر رد شوند
        for _ in range(5):
            response = self.client.post(
                self.activation_url,
                payload,
                format="json",
            )

            self.assertEqual(
                response.status_code,
                status.HTTP_400_BAD_REQUEST,
            )

        # درخواست ششم باید به دلیل عبور از محدودیت مسدود شود
        response = self.client.post(
            self.activation_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_429_TOO_MANY_REQUESTS,
        )

    # بررسی اعمال محدودیت فعال‌سازی برای کاربر احراز هویت‌شده
    def test_employee_activation_rate_limit_applies_to_authenticated_users(self):
        self.client.force_authenticate(user=self.reception)

        payload = {
            "activation_code": "invalid-code",
            "username": "authenticated_rate_limit_user",
            "password": "StrongPass!983",
            "confirm_password": "StrongPass!983",
        }

        for _ in range(5):
            response = self.client.post(
                self.activation_url,
                payload,
                format="json",
            )

            self.assertEqual(
                response.status_code,
                status.HTTP_400_BAD_REQUEST,
            )

        response = self.client.post(
            self.activation_url,
            payload,
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_429_TOO_MANY_REQUESTS,
        )


    # بررسی rollback ایجاد کارمند در صورت شکست ثبت رویداد Timeline
    @patch(
        "employees.views.create_timeline_event",
        side_effect=Exception("Timeline failure"),
    )
    def test_employee_creation_rolls_back_if_timeline_fails(
        self,
        mock_timeline,
    ):
        self.client.force_authenticate(user=self.manager)
        self.client.raise_request_exception = False

        response = self.client.post(
            self.list_url,
            {
                "first_name": "Sara",
                "last_name": "Karimi",
                "role": User.Role.INVENTORY,
                "phone": "09129999998",
                "position": "Inventory Staff",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

        self.assertFalse(
            Employee.objects.filter(phone="09129999998").exists()
        )

        mock_timeline.assert_called_once()

    # بررسی rollback تغییر وضعیت کارمند و حساب متصل در صورت شکست Timeline
    @patch(
        "employees.views.create_timeline_event",
        side_effect=Exception("Timeline failure"),
    )
    def test_employee_status_change_rolls_back_if_timeline_fails(
        self,
        mock_timeline,
    ):
        user = User.objects.create_user(
            username="rollback_employee",
            password="TestPass123!",
            role=User.Role.RECEPTION,
        )

        self.employee.user = user
        self.employee.save(update_fields=["user"])

        self.client.force_authenticate(user=self.manager)
        self.client.raise_request_exception = False

        response = self.client.post(self.toggle_status_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

        self.employee.refresh_from_db()
        user.refresh_from_db()

        self.assertTrue(self.employee.is_active)
        self.assertTrue(user.is_active)

        mock_timeline.assert_called_once()

        # جلوگیری از ویرایش اطلاعات کارمند توسط کاربر غیرمدیر
    def test_non_manager_cannot_update_employee(self):
        employee = Employee.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09120000000",
            position="Receptionist",
            role=User.Role.RECEPTION,
        )

        self.client.force_authenticate(user=self.reception)

        response = self.client.patch(
            reverse("employee-detail", args=[employee.id]),
            {"position": "Manager"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # جلوگیری از حذف کارمند توسط کاربر غیرمدیر
    def test_non_manager_cannot_delete_employee(self):
        employee = Employee.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09120000000",
            position="Receptionist",
            role=User.Role.RECEPTION,
        )

        self.client.force_authenticate(user=self.reception)

        response = self.client.delete(
            reverse("employee-detail", args=[employee.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertTrue(
            Employee.objects.filter(id=employee.id).exists()
        )


class EmployeeActivationConcurrencyTests(TransactionTestCase):

    def setUp(self):
        cache.clear()

        self.employee = Employee.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            role=User.Role.RECEPTION,
            phone="09120000000",
            position="Receptionist",
        )

        self.activation_url = reverse("employee-activation")
        self.activation_code = self.employee.activation_code

    # بررسی جلوگیری از فعال‌سازی هم‌زمان یک کد توسط دو درخواست
    def test_activation_code_can_only_be_used_once_concurrently(self):
        barrier = threading.Barrier(2)
        results = []
        errors = []

        def activate_account(username):
            close_old_connections()

            try:
                client = APIClient()

                payload = {
                    "activation_code": self.activation_code,
                    "username": username,
                    "password": "StrongPass!983",
                    "confirm_password": "StrongPass!983",
                }

                barrier.wait(timeout=10)

                response = client.post(
                    self.activation_url,
                    payload,
                    format="json",
                )

                results.append(response.status_code)

            except Exception as exc:
                errors.append(exc)

            finally:
                close_old_connections()

        threads = [
            threading.Thread(
                target=activate_account,
                args=("concurrent_employee_1",),
            ),
            threading.Thread(
                target=activate_account,
                args=("concurrent_employee_2",),
            ),
        ]

        for thread in threads:
            thread.start()

        for thread in threads:
            thread.join(timeout=30)

        self.assertFalse(
            any(thread.is_alive() for thread in threads),
            "Activation threads did not finish.",
        )

        self.assertEqual(errors, [])
        self.assertEqual(len(results), 2)

        self.assertEqual(
            sorted(results),
            [
                status.HTTP_201_CREATED,
                status.HTTP_400_BAD_REQUEST,
            ],
        )

        self.assertEqual(
            User.objects.filter(
                username__in=[
                    "concurrent_employee_1",
                    "concurrent_employee_2",
                ]
            ).count(),
            1,
        )

        self.employee.refresh_from_db()

        self.assertIsNotNone(self.employee.user)
        self.assertIsNone(self.employee.activation_code)

class EmployeeAdminDeletionTests(TestCase):

    def setUp(self):
        # ساخت مدیر برای شبیه‌سازی درخواست پنل مدیریت
        self.admin_user = User.objects.create_superuser(
            username="employee_admin",
            password="TestPass123!",
            email="employee_admin@example.com",
        )

        self.request = RequestFactory().get("/admin/employees/employee/")
        self.request.user = self.admin_user

        self.employee_admin = EmployeeAdmin(Employee, AdminSite())

        self.employee = Employee.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09120000000",
            position="Receptionist",
        )

    def test_employee_deletion_is_disabled(self):
        # بررسی ممنوع بودن حذف دائمی کارمند در پنل مدیریت
        self.assertFalse(
            self.employee_admin.has_delete_permission(
                self.request,
                self.employee,
            )
        )

    def test_bulk_employee_deletion_action_is_unavailable(self):
        # بررسی غیرفعال بودن عملیات حذف گروهی کارمندان
        actions = self.employee_admin.get_actions(self.request)

        self.assertNotIn("delete_selected", actions)
