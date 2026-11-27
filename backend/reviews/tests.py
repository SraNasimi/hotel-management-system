
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from threading import Barrier
from unittest.mock import patch
from uuid import uuid4

from django.db import close_old_connections
from django.db.models.deletion import ProtectedError
from django.test import TestCase, TransactionTestCase
from django.urls import reverse
from django.utils import timezone

from rest_framework import status
from rest_framework.test import APIClient

from assets.models import Asset
from guests.models import Guest
from hotel_timeline.models import TimelineEvent
from reservations.models import Reservation
from reviews.models import Review
from rooms.models import Room
from rooms.qr import create_room_qr_token
from tasks.models import Task
from users.models import MaintenanceSkill, User
from datetime import date, timedelta
from reservations.models import Reservation

class ReviewModelTests(TestCase):
    def setUp(self):
        self.guest = Guest.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09120000001",
        )
        self.room = Room.objects.create(
            number="REV101",
            floor=1,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=100,
        )

    # بررسی نمایش متنی نظر مهمان
    def test_review_string_representation(self):
        review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=5,
            comment="Excellent",
        )
        self.assertEqual(str(review), "Ali Ahmadi - 5 Stars")

    # بررسی انتشار پیش‌فرض نظر
    def test_review_is_published_by_default(self):
        review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=4,
        )
        self.assertTrue(review.is_published)

    # بررسی مقادیر پیش‌فرض پاسخ کارکنان
    def test_staff_reply_fields_are_empty_by_default(self):
        review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=4,
        )
        self.assertEqual(review.staff_reply, "")
        self.assertIsNone(review.replied_at)

    # بررسی امکان ثبت نظر بدون اتاق مرتبط
    def test_review_can_exist_without_room(self):
        review = Review.objects.create(
            guest=self.guest,
            rating=3,
        )
        self.assertIsNone(review.room)

    # بررسی ایجاد رویداد Timeline هنگام ثبت نظر
    def test_creating_review_creates_timeline_event(self):
        before_count = TimelineEvent.objects.count()

        Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=5,
            comment="Great service",
        )

        self.assertEqual(
            TimelineEvent.objects.count(),
            before_count + 1,
        )
        event = TimelineEvent.objects.latest("id")
        self.assertEqual(event.title, "New Review")

    # بررسی عدم ایجاد رویداد جدید Timeline هنگام ویرایش نظر
    def test_updating_review_does_not_create_new_review_event(self):
        review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=4,
        )
        before_count = TimelineEvent.objects.count()

        review.comment = "Updated comment"
        review.save()

        self.assertEqual(TimelineEvent.objects.count(), before_count)

    # بررسی جلوگیری از حذف مهمان و حفظ نظر ثبت‌شده مرتبط با او
    def test_guest_with_review_cannot_be_deleted(self):
        review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=5,
        )
        review_id = review.id
        guest_id = self.guest.id

        with self.assertRaises(ProtectedError):
            self.guest.delete()

        self.assertTrue(
            Guest.objects.filter(id=guest_id).exists()
        )
        self.assertTrue(
            Review.objects.filter(id=review_id).exists()
        )

    # بررسی جلوگیری از حذف گروهی مهمان‌ها در صورت وجود سابقه عملیاتی
    def test_bulk_delete_guests_is_blocked_when_history_exists(self):
        guest_without_history = Guest.objects.create(
            first_name="Reza",
            last_name="Ahmadi",
            phone="09129999999",
        )

        review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=5,
        )

        guest_ids = [
            self.guest.id,
            guest_without_history.id,
        ]

        with self.assertRaises(ProtectedError):
            Guest.objects.filter(id__in=guest_ids).delete()

        self.assertTrue(
            Guest.objects.filter(id=self.guest.id).exists()
        )
        self.assertTrue(
            Guest.objects.filter(
                id=guest_without_history.id
            ).exists()
        )
        self.assertTrue(
            Review.objects.filter(id=review.id).exists()
        )

    # بررسی جلوگیری از حذف اتاق دارای نظر و حفظ سوابق آن
    def test_room_with_review_cannot_be_deleted(self):
        review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=5,
        )

        room_id = self.room.id
        review_id = review.id

        with self.assertRaises(ProtectedError):
            self.room.delete()

        self.assertTrue(
            Room.objects.filter(id=room_id).exists()
        )
        self.assertTrue(
            Review.objects.filter(id=review_id).exists()
        )

        review.refresh_from_db()
        self.assertEqual(review.room_id, room_id)

    # بررسی حفظ نظر مهمان پس از حذف رزرو و قطع ارتباط آن با رزرو
    def test_review_is_preserved_when_reservation_is_deleted(self):
        reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=date.today(),
            check_out=date.today() + timedelta(days=2),
            number_of_guests=1,
        )

        review = Review.objects.create(
            guest=self.guest,
            reservation=reservation,
            room=self.room,
            rating=5,
            comment="Excellent stay",
        )

        review_id = review.id
        reservation.delete()

        review.refresh_from_db()

        self.assertTrue(
            Review.objects.filter(id=review_id).exists()
        )
        self.assertIsNone(review.reservation_id)
        self.assertEqual(review.guest_id, self.guest.id)
        self.assertEqual(review.room_id, self.room.id)

    # بررسی بازگشت ذخیره Review در صورت شکست ایجاد رویداد Timeline
    @patch("reviews.models.create_timeline_event")
    def test_review_creation_rolls_back_if_timeline_event_fails(
        self,
        mock_create_timeline_event,
    ):
        mock_create_timeline_event.side_effect = Exception(
            "Timeline failure"
        )

        initial_count = Review.objects.count()

        with self.assertRaises(Exception):
            Review.objects.create(
                guest=self.guest,
                room=self.room,
                rating=5,
                comment="Excellent stay",
            )

        self.assertEqual(Review.objects.count(), initial_count)


class ReviewAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()

        self.manager = User.objects.create_user(
            username="review_manager",
            password="StrongPass123!",
            role=User.Role.MANAGER,
        )
        self.reception = User.objects.create_user(
            username="review_reception",
            password="StrongPass123!",
            role=User.Role.RECEPTION,
        )
        self.housekeeping = User.objects.create_user(
            username="review_housekeeping",
            password="StrongPass123!",
            role=User.Role.HOUSEKEEPING,
        )
        self.maintenance = User.objects.create_user(
            username="review_maintenance",
            password="StrongPass123!",
            role=User.Role.MAINTENANCE,
        )

        # ساخت کاربر انبار برای بررسی محدودیت دسترسی به نظرات داخلی
        self.inventory = User.objects.create_user(
            username="review_inventory",
            password="StrongPass123!",
            role=User.Role.INVENTORY,
        )

        self.guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09120000002",
        )
        self.room = Room.objects.create(
            number="REV201",
            floor=2,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=150,
        )
        self.review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=4,
            comment="Good stay",
        )

        self.review_url = reverse("review-list")
        self.detail_url = reverse(
            "review-detail",
            args=[self.review.id],
        )
        self.public_url = reverse("public-review-list")

    # بررسی عدم دسترسی کاربر ناشناس به نظرات داخلی
    def test_anonymous_user_cannot_list_internal_reviews(self):
        response = self.client.get(self.review_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    # بررسی دسترسی مدیر به فهرست نظرات
    def test_manager_can_list_reviews(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.review_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsInstance(response.data, list)
        self.assertGreaterEqual(len(response.data), 1)

    # بررسی دسترسی پذیرش به فهرست نظرات
    def test_reception_can_list_reviews(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.review_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی دسترسی خانه‌داری به فهرست نظرات داخلی
    def test_housekeeping_can_list_internal_reviews(self):
        self.client.force_authenticate(user=self.housekeeping)
        response = self.client.get(self.review_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی دسترسی تعمیرات به فهرست نظرات داخلی
    def test_maintenance_can_list_internal_reviews(self):
        self.client.force_authenticate(user=self.maintenance)
        response = self.client.get(self.review_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی دسترسی انبار به فهرست نظرات داخلی
    def test_inventory_can_list_internal_reviews(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.get(self.review_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )

    # بررسی دسترسی انبار به جزئیات نظر داخلی
    def test_inventory_can_view_internal_review_detail(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.get(self.detail_url)

        self.assertEqual(
            response.status_code,
            status.HTTP_200_OK,
        )


    # بررسی نمایش اطلاعات تکمیلی نظر در پاسخ API
    def test_review_detail_contains_guest_and_room_information(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertEqual(response.data["guest_name"], "Sara Karimi")
        self.assertEqual(response.data["room_number"], "REV201")

    # بررسی فیلتر نظرات داخلی بر اساس اتاق
    def test_internal_reviews_can_be_filtered_by_room(self):
        other_room = Room.objects.create(
            number="REV202",
            floor=2,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

        other_review = Review.objects.create(
            guest=self.guest,
            room=other_room,
            rating=5,
            comment="Another room review",
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(
            self.review_url,
            {"room": self.room.id},
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)

        review_ids = [item["id"] for item in response.data]

        self.assertIn(self.review.id, review_ids)
        self.assertNotIn(other_review.id, review_ids)

    # بررسی نمایش وظایف تکمیل‌شده مرتبط با نظر در API داخلی
    def test_internal_review_contains_resolved_issues(self):
        task = Task.objects.create(
            title="Repair bathroom light",
            review=self.review,
            assigned_to=self.housekeeping,
            created_by=self.manager,
            status=Task.Status.COMPLETED,
        )

        self.client.force_authenticate(user=self.manager)

        response = self.client.get(self.detail_url)

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("resolved_issues", response.data)
        self.assertIn(
            task.title,
            response.data["resolved_issues"],
        )

    # بررسی ممنوع بودن ایجاد مستقیم نظر از API داخلی
    def test_review_creation_is_not_allowed(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            self.review_url,
            {
                "guest": self.guest.id,
                "room": self.room.id,
                "rating": 5,
                "comment": "New review",
            },
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی ممنوع بودن ویرایش مستقیم نظر از API داخلی
    def test_review_update_is_not_allowed(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.patch(
            self.detail_url,
            {"comment": "Changed"},
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی ممنوع بودن حذف نظر از API داخلی
    def test_review_delete_is_not_allowed(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.delete(self.detail_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی پاسخ مدیر به نظر مهمان
    def test_manager_can_reply_to_review(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": "Thank you for your feedback."},
            format="json",
        )

        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.review.refresh_from_db()
        self.assertEqual(
            self.review.staff_reply,
            "Thank you for your feedback.",
        )
        self.assertIsNotNone(self.review.replied_at)

    # بررسی پاسخ پذیرش به نظر مهمان
    def test_reception_can_reply_to_review(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": "We appreciate your feedback."},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    # بررسی رد پاسخ خالی به نظر
    def test_empty_review_reply_is_rejected(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": "   "},
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ممنوع بودن پاسخ کارکنان غیرمجاز
    def test_housekeeping_cannot_reply_to_review(self):
        self.client.force_authenticate(user=self.housekeeping)
        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": "Reply"},
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_403_FORBIDDEN)

    # بررسی ممنوع بودن ثبت پاسخ توسط واحد تعمیرات
    def test_maintenance_cannot_reply_to_review(self):
        self.client.force_authenticate(user=self.maintenance)
        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": "Maintenance reply"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوع بودن ثبت پاسخ توسط واحد انبار
    def test_inventory_cannot_reply_to_review(self):
        self.client.force_authenticate(user=self.inventory)
        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": "Inventory reply"},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی ممنوع بودن ساخت Task بدون عنوان
    def test_create_task_requires_title(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            reverse("review-create-task", args=[self.review.id]),
            {"assigned_to": self.housekeeping.id},
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی رد عنوان Task با نوع داده نامعتبر
    def test_create_task_rejects_non_string_title(self):
        self.client.force_authenticate(user=self.reception)
        self.client.raise_request_exception = False

        invalid_titles = [None, 123, ["Invalid title"]]

        for title in invalid_titles:
            with self.subTest(title=title):
                response = self.client.post(
                    reverse(
                        "review-create-task",
                        args=[self.review.id],
                    ),
                    {
                        "title": title,
                        "assigned_to": self.housekeeping.id,
                    },
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

    # بررسی ممنوع بودن ساخت Task بدون مسئول
    def test_create_task_requires_assignee(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            reverse("review-create-task", args=[self.review.id]),
            {"title": "Fix issue"},
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد اولویت نامعتبر هنگام ساخت Task
    def test_create_task_rejects_invalid_priority(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            reverse("review-create-task", args=[self.review.id]),
            {
                "title": "Fix issue",
                "assigned_to": self.housekeeping.id,
                "priority": "INVALID",
            },
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد مسئول ناموجود هنگام ساخت Task
    def test_create_task_rejects_invalid_assignee(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            reverse("review-create-task", args=[self.review.id]),
            {
                "title": "Fix issue",
                "assigned_to": 999999,
            },
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی ساخت Task از Review و ثبت اطلاعات آن
    def test_reception_can_create_task_from_review(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            reverse("review-create-task", args=[self.review.id]),
            {
                "title": "Check room issue",
                "description": "Inspect the reported issue.",
                "assigned_to": self.housekeeping.id,
                "priority": "HIGH",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )
        self.assertTrue(
            Task.objects.filter(
                title="Check room issue",
                review=self.review,
                assigned_to=self.housekeeping,
                created_by=self.reception,
                priority=Task.Priority.HIGH,
            ).exists()
        )

    # بررسی رد انتخاب Asset ناموجود برای Task
    def test_create_task_rejects_nonexistent_asset(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            reverse("review-create-task", args=[self.review.id]),
            {
                "title": "Inspect asset",
                "assigned_to": self.housekeeping.id,
                "asset": 999999,
            },
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد اختصاص Maintenance Skill به نیروی غیرتعمیرات
    def test_create_task_rejects_skill_for_non_maintenance_assignee(self):
        skill = MaintenanceSkill.objects.create(name="Plumbing")
        self.client.force_authenticate(user=self.reception)

        response = self.client.post(
            reverse("review-create-task", args=[self.review.id]),
            {
                "title": "Inspect issue",
                "assigned_to": self.housekeeping.id,
                "skill": skill.id,
            },
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی عدم دسترسی کاربران ناشناس به ساخت Task از Review
    def test_anonymous_user_cannot_create_task_from_review(self):
        response = self.client.post(
            reverse("review-create-task", args=[self.review.id]),
            {
                "title": "Inspect issue",
                "assigned_to": self.housekeeping.id,
            },
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

        # بررسی بازگشت ساخت Task در صورت شکست ایجاد رویداد Timeline
    def test_create_task_rolls_back_when_timeline_creation_fails(self):
        self.client.force_authenticate(user=self.reception)

        with patch(
            "reviews.views.create_timeline_event",
            side_effect=Exception("Timeline failure"),
        ):
            with self.assertRaises(Exception):
                self.client.post(
                    reverse("review-create-task", args=[self.review.id]),
                    {
                        "title": "Check room issue",
                        "description": "Inspect the reported issue.",
                        "assigned_to": self.housekeeping.id,
                        "priority": "HIGH",
                    },
                    format="json",
                )

        self.assertFalse(
            Task.objects.filter(
                title="Check room issue",
                review=self.review,
            ).exists()
        )

     # بررسی بازگشت پاسخ کارمند در صورت شکست ایجاد رویداد Timeline
    def test_review_reply_rolls_back_when_timeline_creation_fails(self):
        self.client.force_authenticate(user=self.manager)

        original_reply = self.review.staff_reply

        with patch(
            "reviews.views.create_timeline_event",
            side_effect=Exception("Timeline failure"),
        ):
            with self.assertRaises(Exception):
                self.client.post(
                    reverse("review-reply", args=[self.review.id]),
                    {"staff_reply": "Thank you for your feedback."},
                    format="json",
                )

        self.review.refresh_from_db()

        self.assertEqual(self.review.staff_reply, original_reply)
        self.assertIsNone(self.review.replied_at)

        # بررسی رد پاسخ null
    def test_review_reply_rejects_null_value(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": None},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد پاسخ عددی
    def test_review_reply_rejects_numeric_value(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": 12345},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی رد پاسخ از نوع لیست
    def test_review_reply_rejects_list_value(self):
        self.client.force_authenticate(user=self.manager)

        response = self.client.post(
            reverse("review-reply", args=[self.review.id]),
            {"staff_reply": ["Good", "Thanks"]},
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

        # بررسی رد توضیحات Task با نوع داده نامعتبر
    def test_create_task_rejects_non_string_description(self):
        self.client.force_authenticate(user=self.reception)
        self.client.raise_request_exception = False

        invalid_descriptions = [None, 123, ["Invalid description"]]

        for description in invalid_descriptions:
            with self.subTest(description=description):
                response = self.client.post(
                    reverse(
                        "review-create-task",
                        args=[self.review.id],
                    ),
                    {
                        "title": "Test Task",
                        "description": description,
                        "assigned_to": self.housekeeping.id,
                    },
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        # بررسی رد اولویت Task با نوع داده نامعتبر
    def test_create_task_rejects_non_string_priority(self):
        self.client.force_authenticate(user=self.reception)
        self.client.raise_request_exception = False

        invalid_priorities = [None, 123, ["HIGH"], {"priority": "HIGH"}]

        for priority in invalid_priorities:
            with self.subTest(priority=priority):
                response = self.client.post(
                    reverse(
                        "review-create-task",
                        args=[self.review.id],
                    ),
                    {
                        "title": "Test Task",
                        "assigned_to": self.housekeeping.id,
                        "priority": priority,
                    },
                    format="json",
                )

                self.assertEqual(
                    response.status_code,
                    status.HTTP_400_BAD_REQUEST,
                )

        # بررسی رد شناسه‌های غیرعددی برای فیلدهای Task
    def test_create_task_rejects_invalid_id_types(self):
        self.client.force_authenticate(user=self.reception)
        self.client.raise_request_exception = False

        invalid_values = [
            ["invalid"],
            {"id": 1},
        ]

        fields = ["assigned_to", "asset", "skill"]

        for field in fields:
            for value in invalid_values:
                with self.subTest(field=field, value=value):
                    data = {
                        "title": "Test Task",
                        "assigned_to": self.housekeeping.id,
                    }
                    data[field] = value

                    response = self.client.post(
                        reverse(
                            "review-create-task",
                            args=[self.review.id],
                        ),
                        data,
                        format="json",
                    )

                    self.assertEqual(
                        response.status_code,
                        status.HTTP_400_BAD_REQUEST,
                    )

class PublicReviewAPITests(TestCase):
    def setUp(self):
        self.client = APIClient()
        self.guest = Guest.objects.create(
            first_name="Reza",
            last_name="Moradi",
            phone="09120000003",
        )
        self.room = Room.objects.create(
            number="PUB301",
            floor=3,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )
        self.qr_token = create_room_qr_token(self.room)
        self.published_review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=5,
            comment="Wonderful",
            is_published=True,
        )
        self.unpublished_review = Review.objects.create(
            guest=self.guest,
            room=self.room,
            rating=1,
            comment="Private review",
            is_published=False,
        )
        self.url = reverse("public-review-list")

    # بررسی دسترسی عمومی به نظرات منتشرشده
    def test_anonymous_user_can_list_public_reviews(self):
        response = self.client.get(self.url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIsInstance(response.data, list)

    # بررسی عدم نمایش نظرات منتشرنشده در API عمومی
    def test_unpublished_reviews_are_hidden(self):
        response = self.client.get(self.url)
        review_ids = [item["id"] for item in response.data]

        self.assertIn(self.published_review.id, review_ids)
        self.assertNotIn(self.unpublished_review.id, review_ids)

    # بررسی فیلتر نظرات عمومی بر اساس اتاق
    def test_public_reviews_can_be_filtered_by_room(self):
        other_room = Room.objects.create(
            number="PUB302",
            floor=3,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )
        other_guest = Guest.objects.create(
            first_name="Nima",
            last_name="Ahmadi",
            phone="09120000004",
        )
        other_review = Review.objects.create(
            guest=other_guest,
            room=other_room,
            rating=4,
            comment="Another room",
        )

        response = self.client.get(
            self.url,
            {"room": self.room.id},
        )
        review_ids = [item["id"] for item in response.data]

        self.assertIn(self.published_review.id, review_ids)
        self.assertNotIn(other_review.id, review_ids)

    # بررسی نمایش نام مهمان و کارهای تکمیل‌شده در نظر عمومی
    def test_public_review_contains_expected_fields(self):
        response = self.client.get(self.url)
        review_data = next(
            item
            for item in response.data
            if item["id"] == self.published_review.id
        )

        self.assertEqual(review_data["guest_name"], "Guest")
        self.assertEqual(review_data["rating"], 5)
        self.assertEqual(review_data["comment"], "Wonderful")
        self.assertNotIn("resolved_issues", review_data)

    # بررسی ممنوع بودن ایجاد نظر از API عمومی
    def test_public_review_creation_is_not_allowed(self):
        response = self.client.post(
            self.url,
            {
                "rating": 5,
                "comment": "New public review",
            },
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی ممنوع بودن ویرایش نظر از API عمومی
    def test_public_review_update_is_not_allowed(self):
        response = self.client.patch(
            reverse(
                "public-review-detail",
                args=[self.published_review.id],
            ),
            {"comment": "Changed"},
            format="json",
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    # بررسی ممنوع بودن حذف نظر از API عمومی
    def test_public_review_delete_is_not_allowed(self):
        response = self.client.delete(
            reverse(
                "public-review-detail",
                args=[self.published_review.id],
            )
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )

        # ساخت رزرو فعال برای آزمایش ثبت نظر عمومی
    def create_active_reservation(self):
        today = timezone.localdate()

        return Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=today - timezone.timedelta(days=2),
            check_out=today + timezone.timedelta(days=2),
            status=Reservation.Status.CHECKED_IN,
        )

    # بررسی ثبت موفق نظر در زمان اقامت فعال
    def test_guest_can_submit_review_during_active_stay(self):
        reservation = self.create_active_reservation()

        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": self.qr_token,
                "rating": 5,
                "comment": "Excellent stay",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_201_CREATED,
        )

        review = Review.objects.get(reservation=reservation)

        self.assertEqual(review.guest, self.guest)
        self.assertEqual(review.room, self.room)
        self.assertEqual(review.rating, 5)
        self.assertEqual(review.comment, "Excellent stay")
        self.assertTrue(review.is_published)

    # بررسی جلوگیری از ثبت نظر بدون اقامت فعال
    def test_guest_cannot_submit_review_without_active_stay(self):
        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": self.qr_token,
                "rating": 4,
                "comment": "Good stay",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )
        self.assertEqual(Review.objects.filter(room=self.room).count(), 2)

    # بررسی جلوگیری از ثبت نظر پیش از تاریخ ورود
    def test_guest_cannot_submit_review_before_check_in(self):
        today = timezone.localdate()

        Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=today + timezone.timedelta(days=1),
            check_out=today + timezone.timedelta(days=3),
            status=Reservation.Status.CHECKED_IN,
        )

        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": self.qr_token,
                "rating": 5,
                "comment": "Good",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از ثبت نظر پس از پایان اقامت
    def test_guest_cannot_submit_review_after_check_out(self):
        today = timezone.localdate()

        Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=today - timezone.timedelta(days=3),
            check_out=today,
            status=Reservation.Status.CHECKED_IN,
        )

        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": self.qr_token,
                "rating": 5,
                "comment": "Good",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # بررسی جلوگیری از ثبت نظر تکراری برای یک رزرو
    def test_guest_cannot_submit_duplicate_review_for_same_stay(self):
        reservation = self.create_active_reservation()

        Review.objects.create(
            guest=self.guest,
            reservation=reservation,
            room=self.room,
            rating=4,
            comment="Previous review",
        )

        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": self.qr_token,
                "rating": 5,
                "comment": "Another review",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_409_CONFLICT,
        )

        self.assertEqual(
            Review.objects.filter(reservation=reservation).count(),
            1,
        )

    # بررسی جلوگیری از ثبت نظر در صورت وجود چند اقامت فعال برای اتاق
    def test_guest_cannot_submit_review_when_multiple_active_stays_exist(self):
        self.create_active_reservation()

        another_guest = Guest.objects.create(
            first_name="Mina",
            last_name="Ahmadi",
            phone="09120000005",
        )

        today = timezone.localdate()

        Reservation.objects.create(
            guest=another_guest,
            room=self.room,
            check_in=today - timezone.timedelta(days=1),
            check_out=today + timezone.timedelta(days=2),
            status=Reservation.Status.CHECKED_IN,
        )

        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": self.qr_token,
                "rating": 4,
                "comment": "Good",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_409_CONFLICT,
        )
        # بررسی بازگشت ثبت نظر در صورت شکست ایجاد رویداد Timeline
    def test_review_creation_rolls_back_when_timeline_creation_fails(self):
        reservation = self.create_active_reservation()

        with patch(
            "reviews.models.create_timeline_event",
            side_effect=Exception("Timeline failure"),
        ):
            with self.assertRaises(Exception):
                self.client.post(
                    reverse("public-review-submit"),
                    {
                        "room_id": self.room.id,
                        "qr_token": self.qr_token,
                        "rating": 5,
                        "comment": "Excellent stay",
                    },
                    format="json",
                )

        self.assertFalse(
            Review.objects.filter(reservation=reservation).exists()
        )

        # تست رد ثبت Review بدون توکن QR
    def test_review_submission_without_qr_token_is_rejected(self):
        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "rating": 5,
                "comment": "Excellent stay",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    # تست رد ثبت Review با توکن QR نامعتبر
    def test_review_submission_with_invalid_qr_token_is_rejected(self):
        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": "invalid-qr-token",
                "rating": 5,
                "comment": "Excellent stay",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست جلوگیری از استفاده از توکن QR اتاق دیگر
    def test_review_submission_with_another_room_qr_token_is_rejected(self):
        another_room = Room.objects.create(
            number="PUB399",
            floor=3,
            room_type=Room.RoomType.SINGLE,
            capacity=1,
            price_per_night=100,
        )

        another_room_token = create_room_qr_token(another_room)

        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": another_room_token,
                "rating": 5,
                "comment": "Excellent stay",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # تست رد توکن QR قبلی پس از تغییر شناسه محرمانه اتاق
    def test_review_submission_with_old_qr_token_after_rotation_is_rejected(self):
        self.room.qr_nonce = uuid4()
        self.room.save(update_fields=["qr_nonce"])

        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": self.qr_token,
                "rating": 5,
                "comment": "Excellent stay",
            },
            format="json",
        )

        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    # بررسی اینکه برای اتاق غیرفعال، حتی با توکن QR قبلی، ثبت نظر انجام نمی‌شود.
    def test_review_submission_rejected_for_inactive_room(self):
        reservation = self.create_active_reservation()

        self.room.is_active = False
        self.room.save()

        response = self.client.post(
            reverse("public-review-submit"),
            {
                "room_id": self.room.id,
                "qr_token": self.qr_token,
                "rating": 5,
                "comment": "Great stay",
            },
            format="json",
        )

        self.assertEqual(response.status_code, 403)
        self.assertFalse(
            Review.objects.filter(reservation=reservation).exists()
        )

class ConcurrentPublicReviewSubmissionTests(TransactionTestCase):

    def setUp(self):
        self.guest = Guest.objects.create(
            first_name="Concurrent",
            last_name="Guest",
            phone="09120000006",
        )

        self.room = Room.objects.create(
            number="CON401",
            floor=4,
            room_type=Room.RoomType.DOUBLE,
            capacity=2,
            price_per_night=200,
        )

        self.qr_token = create_room_qr_token(self.room)

        today = timezone.localdate()

        self.reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=today - timezone.timedelta(days=1),
            check_out=today + timezone.timedelta(days=2),
            status=Reservation.Status.CHECKED_IN,
        )

        self.url = reverse("public-review-submit")

    # بررسی جلوگیری از ثبت دو نظر هم‌زمان برای یک رزرو
    def test_concurrent_requests_create_only_one_review(self):
        barrier = Barrier(2)

        def submit_review():
            close_old_connections()

            try:
                barrier.wait(timeout=10)

                client = APIClient()

                return client.post(
                    self.url,
                    {
                        "room_id": self.room.id,
                        "qr_token": self.qr_token,
                        "rating": 5,
                        "comment": "Concurrent review",
                    },
                    format="json",
                ).status_code

            finally:
                close_old_connections()

        with ThreadPoolExecutor(max_workers=2) as executor:
            futures = [
                executor.submit(submit_review)
                for _ in range(2)
            ]

            responses = [
                future.result(timeout=30)
                for future in futures
            ]

        self.assertCountEqual(
            responses,
            [
                status.HTTP_201_CREATED,
                status.HTTP_409_CONFLICT,
            ],
        )

        self.assertEqual(
            Review.objects.filter(
                reservation=self.reservation,
            ).count(),
            1,
        )