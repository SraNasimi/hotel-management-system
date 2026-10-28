from datetime import date, timedelta
from unittest.mock import patch

from django.core.exceptions import ValidationError as DjangoValidationError
from django.test import TestCase
from django.urls import reverse
from rest_framework import status
from rest_framework.test import APITestCase

from users.models import User
from guests.models import Guest
from rooms.models import Room
from reservations.models import Reservation
from housekeeping.models import HousekeepingTask
from notifications.models import Notification
from hotel_timeline.models import TimelineEvent


class ReservationModelTests(TestCase):

    def setUp(self):
        self.guest = Guest.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09123456789",
        )
        self.room = Room.objects.create(
            number="201",
            floor=2,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=1000000,
            status="AVAILABLE",
        )
        self.today = date.today()

    def test_total_amount_is_calculated_from_nights(self):
        reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
            number_of_guests=2,
        )
        self.assertEqual(reservation.total_amount, 3000000)

    def test_check_out_must_be_after_check_in(self):
        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=2),
            check_out=self.today,
            number_of_guests=1,
        )
        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    def test_check_in_and_check_out_cannot_be_equal(self):
        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today,
            number_of_guests=1,
        )
        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    def test_number_of_guests_cannot_exceed_room_capacity(self):
        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
            number_of_guests=3,
        )
        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    def test_room_under_cleaning_cannot_be_reserved(self):
        self.room.status = Room.RoomStatus.CLEANING
        self.room.save()

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
            number_of_guests=1,
        )
        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    def test_room_under_maintenance_cannot_be_reserved(self):
        self.room.status = Room.RoomStatus.MAINTENANCE
        self.room.save()

        reservation = Reservation(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=1),
            number_of_guests=1,
        )
        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    def test_overlapping_active_reservation_is_rejected(self):
        Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=3),
            number_of_guests=1,
        )
        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )
        reservation = Reservation(
            guest=another_guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=4),
            number_of_guests=1,
        )
        with self.assertRaises(DjangoValidationError):
            reservation.clean()

    def test_non_overlapping_reservation_is_allowed(self):
        Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today,
            check_out=self.today + timedelta(days=2),
            number_of_guests=1,
        )
        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )
        reservation = Reservation(
            guest=another_guest,
            room=self.room,
            check_in=self.today + timedelta(days=2),
            check_out=self.today + timedelta(days=4),
            number_of_guests=1,
        )
        reservation.clean()


class ReservationAPITests(APITestCase):

    def setUp(self):
        self.manager = User.objects.create_user(
            username="reservation_manager",
            password="TestPass123!",
            role="MANAGER",
        )
        self.reception = User.objects.create_user(
            username="reservation_reception",
            password="TestPass123!",
            role="RECEPTION",
        )
        self.housekeeping = User.objects.create_user(
            username="reservation_housekeeping",
            password="TestPass123!",
            role="HOUSEKEEPING",
        )

        self.guest = Guest.objects.create(
            first_name="Ali",
            last_name="Ahmadi",
            phone="09123456789",
        )
        self.room = Room.objects.create(
            number="301",
            floor=3,
            room_type="DOUBLE",
            capacity=2,
            price_per_night=500000,
            status="AVAILABLE",
        )
        self.today = date.today()
        self.reservation = Reservation.objects.create(
            guest=self.guest,
            room=self.room,
            check_in=self.today + timedelta(days=1),
            check_out=self.today + timedelta(days=3),
            number_of_guests=2,
        )

        self.list_url = reverse("reservation-list")
        self.detail_url = reverse(
            "reservation-detail",
            args=[self.reservation.id],
        )

    def test_unauthenticated_user_cannot_list_reservations(self):
        response = self.client.get(self.list_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_401_UNAUTHORIZED,
        )

    def test_manager_can_list_reservations(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_reception_can_list_reservations(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.get(self.list_url)
        self.assertEqual(response.status_code, status.HTTP_200_OK)

    def test_housekeeping_cannot_list_reservations(self):
        self.client.force_authenticate(user=self.housekeeping)
        response = self.client.get(self.list_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_403_FORBIDDEN,
        )

    def test_reception_can_create_reservation(self):
        another_guest = Guest.objects.create(
            first_name="Sara",
            last_name="Karimi",
            phone="09111111111",
        )
        self.client.force_authenticate(user=self.reception)
        response = self.client.post(
            self.list_url,
            {
                "guest": another_guest.id,
                "room": self.room.id,
                "check_in": str(self.today + timedelta(days=5)),
                "check_out": str(self.today + timedelta(days=7)),
                "number_of_guests": 2,
                "notes": "Test reservation",
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_201_CREATED)
        self.assertEqual(Reservation.objects.count(), 2)

    def test_status_and_total_amount_are_read_only(self):
        self.client.force_authenticate(user=self.reception)
        response = self.client.patch(
            self.detail_url,
            {
                "status": "CHECKED_OUT",
                "total_amount": 1,
            },
            format="json",
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.reservation.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.PENDING,
        )
        self.assertEqual(self.reservation.total_amount, 1000000)

    def test_reservation_cannot_be_deleted(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.delete(self.detail_url)
        self.assertEqual(
            response.status_code,
            status.HTTP_405_METHOD_NOT_ALLOWED,
        )
        self.assertTrue(
            Reservation.objects.filter(pk=self.reservation.pk).exists()
        )

    def test_manager_can_confirm_pending_reservation(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.reservation.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )

    def test_confirming_non_pending_reservation_is_rejected(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("reservation-confirm", args=[self.reservation.id])
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_manager_can_cancel_pending_reservation(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.reservation.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CANCELLED,
        )
        self.assertTrue(
            Reservation.objects.filter(pk=self.reservation.pk).exists()
        )

    def test_checked_in_reservation_cannot_be_cancelled(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("reservation-cancel", args=[self.reservation.id])
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_manager_can_check_in_confirmed_reservation(self):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_IN,
        )
        self.assertEqual(self.room.status, Room.RoomStatus.OCCUPIED)
        self.assertTrue(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.CHECK_IN,
                room_number=self.room.number,
            ).exists()
        )

    def test_pending_reservation_cannot_check_in(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("reservation-check-in", args=[self.reservation.id])
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    def test_manager_can_check_out_guest(self):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])
        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )
        self.assertEqual(response.status_code, status.HTTP_200_OK)

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()
        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_OUT,
        )
        self.assertEqual(self.room.status, Room.RoomStatus.CLEANING)
        self.assertTrue(
            HousekeepingTask.objects.filter(
                room=self.room,
                status=HousekeepingTask.Status.PENDING,
            ).exists()
        )
        self.assertTrue(
            TimelineEvent.objects.filter(
                event_type=TimelineEvent.EventType.CHECK_OUT,
                room_number=self.room.number,
            ).exists()
        )

    def test_pending_reservation_cannot_check_out(self):
        self.client.force_authenticate(user=self.manager)
        response = self.client.post(
            reverse("reservation-check-out", args=[self.reservation.id])
        )
        self.assertEqual(
            response.status_code,
            status.HTTP_400_BAD_REQUEST,
        )

    @patch(
        "reservations.models.notify_managers_and_reception",
        side_effect=RuntimeError("Simulated notification failure"),
    )
    def test_check_in_rolls_back_when_notification_fails(
        self,
        mocked_notification,
    ):
        self.reservation.status = Reservation.Status.CONFIRMED
        self.reservation.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        with self.assertRaises(RuntimeError):
            self.client.post(
                reverse(
                    "reservation-check-in",
                    args=[self.reservation.id],
                )
            )

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CONFIRMED,
        )
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.AVAILABLE,
        )

    @patch(
        "reservations.models.create_timeline_event",
        side_effect=RuntimeError("Simulated timeline failure"),
    )
    def test_check_out_rolls_back_when_timeline_fails(
        self,
        mocked_timeline,
    ):
        self.reservation.status = Reservation.Status.CHECKED_IN
        self.reservation.save(update_fields=["status"])
        self.room.status = Room.RoomStatus.OCCUPIED
        self.room.save(update_fields=["status"])

        self.client.force_authenticate(user=self.manager)

        with self.assertRaises(RuntimeError):
            self.client.post(
                reverse(
                    "reservation-check-out",
                    args=[self.reservation.id],
                )
            )

        self.reservation.refresh_from_db()
        self.room.refresh_from_db()

        self.assertEqual(
            self.reservation.status,
            Reservation.Status.CHECKED_IN,
        )
        self.assertEqual(
            self.room.status,
            Room.RoomStatus.OCCUPIED,
        )
        self.assertFalse(
            HousekeepingTask.objects.filter(
                room=self.room,
                status=HousekeepingTask.Status.PENDING,
            ).exists()
        )