
from datetime import date

from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APIClient

from users.models import User
from employees.models import Employee
from django.core.cache import cache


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

    # بررسی حذف ارتباط پروفایل هنگام حذف حساب کاربری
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

        user.delete()

        employee.refresh_from_db()
        self.assertIsNone(employee.user)
        self.assertTrue(employee.activation_code is None)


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

    # بررسی امکان حذف پروفایل کارمند توسط مدیر
    def test_manager_can_delete_employee(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.delete(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_204_NO_CONTENT,
        )
        self.assertFalse(
            Employee.objects.filter(pk=self.employee.pk).exists()
        )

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
