
from datetime import date, timedelta
from decimal import Decimal

from django.test import TestCase
from django.urls import reverse
from hotel_timeline.models import TimelineEvent
from rest_framework import status
from rest_framework.test import APIClient

from expenses.models import Expense
from users.models import User
from unittest.mock import patch
from django.core.exceptions import ValidationError


class ExpenseModelTests(TestCase):
    def setUp(self):
        self.manager = User.objects.create_user(
            username="expense_manager",
            password="StrongPass123!",
            role=User.Role.MANAGER,
        )

    # بررسی نمایش متنی هزینه
    def test_expense_string_representation(self):
        expense = Expense.objects.create(
            title="Electricity",
            category=Expense.Category.UTILITIES,
            amount=Decimal("2500000.00"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )
        self.assertEqual(str(expense), "Electricity - 2500000.00")

    # بررسی روش پرداخت پیش‌فرض
    def test_default_payment_method_is_card(self):
        expense = Expense.objects.create(
            title="Internet",
            category=Expense.Category.UTILITIES,
            amount=Decimal("100.00"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )
        self.assertEqual(expense.payment_method, Expense.PaymentMethod.CARD)

    # بررسی ثبت هزینه با مقادیر اعشاری
    def test_expense_accepts_decimal_amount(self):
        expense = Expense.objects.create(
            title="Food",
            category=Expense.Category.FOOD,
            amount=Decimal("1234.56"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )
        expense.refresh_from_db()
        self.assertEqual(expense.amount, Decimal("1234.56"))

    # بررسی مجموع هزینه‌ها در حالت خالی
    def test_total_expenses_when_no_expenses_exist(self):
        self.assertEqual(Expense.total_expenses(), 0)

    # بررسی محاسبه مجموع چند هزینه
    def test_total_expenses_sums_all_amounts(self):
        Expense.objects.create(
            title="Expense A",
            category=Expense.Category.FOOD,
            amount=Decimal("100.50"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )
        Expense.objects.create(
            title="Expense B",
            category=Expense.Category.UTILITIES,
            amount=Decimal("200.25"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )
        self.assertEqual(
            Expense.total_expenses(),
            Decimal("300.75"),
        )

    # بررسی ایجاد رویداد Timeline هنگام ثبت هزینه
    def test_creating_expense_creates_timeline_event(self):
        before_count = TimelineEvent.objects.count()

        Expense.objects.create(
            title="Timeline Test",
            category=Expense.Category.OTHER,
            amount=Decimal("500.00"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )

        self.assertEqual(
            TimelineEvent.objects.count(),
            before_count + 1,
        )
        event = TimelineEvent.objects.latest("id")
        self.assertEqual(event.title, "Expense Recorded")

    # بررسی عدم ایجاد رویداد جدید هنگام ویرایش هزینه موجود
    def test_updating_expense_does_not_create_another_timeline_event(self):
        expense = Expense.objects.create(
            title="Original",
            category=Expense.Category.OTHER,
            amount=Decimal("100.00"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )
        before_count = TimelineEvent.objects.count()

        expense.title = "Updated"
        expense.save()

        self.assertEqual(TimelineEvent.objects.count(), before_count)

    # بررسی امکان ثبت هزینه بدون کاربر ثبت‌کننده
    def test_expense_can_have_no_recorded_by(self):
        expense = Expense.objects.create(
            title="Unassigned Expense",
            category=Expense.Category.OTHER,
            amount=Decimal("50.00"),
            expense_date=date.today(),
        )
        self.assertIsNone(expense.recorded_by)

    # بررسی حفظ هزینه پس از حذف کاربر ثبت‌کننده
    def test_expense_remains_when_recording_user_is_deleted(self):
        expense = Expense.objects.create(
            title="Retained Expense",
            category=Expense.Category.OTHER,
            amount=Decimal("50.00"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )
        expense_id = expense.id
        self.manager.delete()

        self.assertTrue(Expense.objects.filter(id=expense_id).exists())
        expense.refresh_from_db()
        self.assertIsNone(expense.recorded_by)

    # بررسی رد شدن تاریخ آینده در اعتبارسنجی مدل Expense
    def test_expense_model_rejects_future_date(self):
        from django.core.exceptions import ValidationError

        expense = Expense(
            title="Future Expense",
            category=Expense.Category.OTHER,
            amount=Decimal("100.00"),
            expense_date=date.today() + timedelta(days=1),
            recorded_by=self.manager,
        )

        with self.assertRaises(ValidationError):
            expense.full_clean()

    # بررسی مجاز بودن تاریخ امروز در اعتبارسنجی مدل Expense
    def test_expense_model_accepts_today_date(self):
        expense = Expense(
            title="Today's Expense",
            category=Expense.Category.OTHER,
            amount=Decimal("100.00"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )

        expense.full_clean()

    # بررسی رد شدن مبلغ صفر در اعتبارسنجی مدل Expense
    def test_expense_model_rejects_zero_amount(self):
        expense = Expense(
            title="Zero Expense",
            category=Expense.Category.OTHER,
            amount=Decimal("0.00"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )

        with self.assertRaises(ValidationError):
            expense.full_clean()

class ExpenseAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.manager = User.objects.create_user(
            username="api_expense_manager",
            password="StrongPass123!",
            role=User.Role.MANAGER,
        )
        self.reception = User.objects.create_user(
            username="api_expense_reception",
            password="StrongPass123!",
            role=User.Role.RECEPTION,
        )
        self.inventory = User.objects.create_user(
            username="api_expense_inventory",
            password="StrongPass123!",
            role=User.Role.INVENTORY,
        )
        self.housekeeping = User.objects.create_user(
            username="api_expense_housekeeping",
            password="StrongPass123!",
            role=User.Role.HOUSEKEEPING,
        )

        self.maintenance = User.objects.create_user(
            username="api_expense_maintenance",
            password="StrongPass123!",
            role=User.Role.MAINTENANCE,
        )

        self.url = reverse("expense-list")
        self.expense = Expense.objects.create(
            title="Existing Expense",
            category=Expense.Category.FOOD,
            amount=Decimal("2500000.00"),
            expense_date=date.today(),
            recorded_by=self.manager,
        )

    # بررسی عدم دسترسی کاربر ناشناس به فهرست هزینه‌ها
    def test_anonymous_user_cannot_list_expenses(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    # بررسی عدم دسترسی مدیر به فهرست هزینه‌ها بدون احراز هویت
    def test_anonymous_user_cannot_create_expense(self):
        response = self.client.post(
            self.url,
            {
                "title": "Anonymous Expense",
                "category": "FOOD",
                "amount": "100.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_401_UNAUTHORIZED)

    # بررسی دسترسی مدیر به فهرست هزینه‌ها
    def test_manager_can_list_expenses(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsInstance(response.data, list)
        self.assertGreaterEqual(len(response.data), 1)

    # بررسی دسترسی مدیر به جزئیات هزینه
    def test_manager_can_retrieve_expense(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(
            reverse("expense-detail", args=[self.expense.id])
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["title"], "Existing Expense")

    # بررسی امکان ثبت هزینه توسط مدیر
    def test_manager_can_create_expense(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.url,
            {
                "title": "New Expense",
                "category": "UTILITIES",
                "amount": "1234.56",
                "expense_date": str(date.today()),
                "recorded_by": self.manager.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertTrue(
            Expense.objects.filter(title="New Expense").exists()
        )

    # بررسی امکان ویرایش هزینه توسط مدیر
    def test_manager_can_update_expense(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.patch(
            reverse("expense-detail", args=[self.expense.id]),
            {"title": "Updated Expense"},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.expense.refresh_from_db()
        self.assertEqual(self.expense.title, "Updated Expense")

    # بررسی جلوگیری از حذف هزینه حتی توسط مدیر
    def test_manager_cannot_delete_expense(self):
        self.client.force_authenticate(user=self.manager)

        expense_id = self.expense.id

        response = self.client.delete(
            reverse("expense-detail", args=[expense_id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertTrue(
            Expense.objects.filter(id=expense_id).exists()
        )

    # بررسی ممنوع بودن فهرست هزینه‌ها برای کاربر پذیرش
    def test_reception_cannot_list_expenses(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی ممنوع بودن ثبت هزینه توسط کاربر پذیرش
    def test_reception_cannot_create_expense(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            self.url,
            {
                "title": "Reception Expense",
                "category": "FOOD",
                "amount": "100.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی ممنوع بودن دسترسی کاربر انبار به هزینه‌ها
    def test_inventory_user_cannot_list_expenses(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی ممنوع بودن دسترسی نیروی خانه‌داری به هزینه‌ها
    def test_housekeeping_user_cannot_list_expenses(self):
        self.client.force_authenticate(user=self.housekeeping)
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی جلوگیری از مشاهده هزینه‌ها توسط نیروی تعمیرات
    def test_maintenance_user_cannot_list_expenses(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.get(self.url)

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از ویرایش هزینه توسط نیروی تعمیرات
    def test_maintenance_user_cannot_update_expense(self):
        self.client.force_authenticate(user=self.maintenance)

        response = self.client.patch(
            reverse("expense-detail", args=[self.expense.id]),
            {"title": "Unauthorized Maintenance Update"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.expense.refresh_from_db()
        self.assertEqual(
            self.expense.title,
            "Existing Expense",
        )

    # بررسی جلوگیری از مشاهده جزئیات هزینه توسط کاربر غیرمدیر
    def test_non_manager_cannot_retrieve_expense(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.get(
            reverse("expense-detail", args=[self.expense.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از ویرایش هزینه توسط کاربر غیرمدیر
    def test_non_manager_cannot_update_expense(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.patch(
            reverse("expense-detail", args=[self.expense.id]),
            {"title": "Unauthorized Update"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی جلوگیری از حذف هزینه توسط کاربر غیرمدیر
    def test_non_manager_cannot_delete_expense(self):
        self.client.force_authenticate(user=self.reception)

        response = self.client.delete(
            reverse("expense-detail", args=[self.expense.id])
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

        self.assertTrue(
            Expense.objects.filter(pk=self.expense.id).exists()
        )

    # بررسی مرتب‌سازی هزینه‌ها بر اساس تاریخ نزولی
    def test_expenses_are_ordered_by_date_descending(self):
        Expense.objects.create(
            title="Older Expense",
            category=Expense.Category.OTHER,
            amount=Decimal("10.00"),
            expense_date=date.today() - timedelta(days=5),
            recorded_by=self.manager,
        )
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsInstance(response.data, list)

        titles = [item["title"] for item in response.data]
        self.assertEqual(titles[0], "Existing Expense")
        self.assertEqual(titles[-1], "Older Expense")
        
    # بررسی رد دسته‌بندی نامعتبر هزینه
    def test_invalid_category_is_rejected(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.url,
            {
                "title": "Invalid Category",
                "category": "INVALID",
                "amount": "100.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی رد روش پرداخت نامعتبر
    def test_invalid_payment_method_is_rejected(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.url,
            {
                "title": "Invalid Payment",
                "category": "FOOD",
                "amount": "100.00",
                "payment_method": "INVALID",
                "expense_date": str(date.today()),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی رد مبلغ منفی هزینه
    def test_negative_amount_is_rejected(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.url,
            {
                "title": "Negative Expense",
                "category": "FOOD",
                "amount": "-10.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی رد شدن مبلغ صفر هنگام ثبت هزینه از طریق API
    def test_zero_amount_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.url,
            {
                "title": "Zero Expense",
                "category": "FOOD",
                "amount": "0.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(
            Expense.objects.filter(title="Zero Expense").exists()
        )

    # بررسی رد شدن مبلغ صفر هنگام ویرایش هزینه از طریق API
    def test_zero_amount_is_rejected_on_update(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            reverse("expense-detail", args=[self.expense.id]),
            {"amount": "0.00"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.expense.refresh_from_db()

        self.assertEqual(
            self.expense.amount,
            Decimal("2500000.00"),
        )

    # بررسی الزامی بودن عنوان هزینه
    def test_title_is_required(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.url,
            {
                "category": "FOOD",
                "amount": "100.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی الزامی بودن تاریخ هزینه
    def test_expense_date_is_required(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.url,
            {
                "title": "Missing Date",
                "category": "FOOD",
                "amount": "100.00",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

    # بررسی رد شدن تاریخ آینده هنگام ثبت Expense از طریق API
    def test_future_expense_date_is_rejected(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.url,
            {
                "title": "Future Expense",
                "category": "FOOD",
                "amount": "100.00",
                "expense_date": str(date.today() + timedelta(days=1)),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertFalse(
            Expense.objects.filter(title="Future Expense").exists()
        )

    # بررسی رد شدن تاریخ آینده هنگام ویرایش Expense از طریق API
    def test_future_expense_date_is_rejected_on_update(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.patch(
            reverse("expense-detail", args=[self.expense.id]),
            {
                "expense_date": str(date.today() + timedelta(days=1)),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        self.expense.refresh_from_db()
        self.assertEqual(self.expense.expense_date, date.today())

    # بررسی رد مبلغ بیش از ظرفیت فیلد
    def test_amount_exceeding_max_digits_is_rejected(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.url,
            {
                "title": "Huge Expense",
                "category": "FOOD",
                "amount": "12345678901.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)

        # بررسی تعیین خودکار ثبت‌کننده هزینه از کاربر احراز هویت‌شده
    def test_expense_recorded_by_is_current_user(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.url,
            {
                "title": "Current User Expense",
                "category": "FOOD",
                "amount": "500.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        expense = Expense.objects.get(title="Current User Expense")
        self.assertEqual(expense.recorded_by, self.manager)

    # بررسی جلوگیری از جعل ثبت‌کننده هزینه توسط مدیر
    def test_manager_cannot_assign_another_recorded_by(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            self.url,
            {
                "title": "Spoofed Recorder Expense",
                "category": "FOOD",
                "amount": "500.00",
                "expense_date": str(date.today()),
                "recorded_by": self.reception.id,
            },
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_201_CREATED)

        expense = Expense.objects.get(title="Spoofed Recorder Expense")
        self.assertEqual(expense.recorded_by, self.manager)

    # بررسی rollback ثبت هزینه در صورت شکست ایجاد رویداد Timeline
    @patch(
        "expenses.models.create_timeline_event",
        side_effect=Exception("Timeline failure"),
    )
    def test_expense_creation_rolls_back_if_timeline_fails(
        self,
        mock_timeline,
    ):
        self.client.force_authenticate(user=self.manager)
        self.client.raise_request_exception = False

        response = self.client.post(
            self.url,
            {
                "title": "Rollback Expense",
                "category": "FOOD",
                "amount": "750.00",
                "expense_date": str(date.today()),
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_500_INTERNAL_SERVER_ERROR,
        )

        self.assertFalse(
            Expense.objects.filter(title="Rollback Expense").exists()
        )

        mock_timeline.assert_called_once()
