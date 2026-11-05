
from django.db import transaction

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from django.core.exceptions import ValidationError as DjangoValidationError

from .models import Reservation
from .serializers import ReservationSerializer
from rooms.models import Room
from users.permissions import IsManagerOrReception
from hotel_timeline.utils import create_timeline_event


class ReservationViewSet(viewsets.ModelViewSet):
    queryset = Reservation.objects.select_related(
        "guest",
        "room",
    ).order_by("-created_at", "-id")

    serializer_class = ReservationSerializer
    permission_classes = [IsManagerOrReception]

    EDITABLE_STATUSES = [
        Reservation.Status.PENDING,
        Reservation.Status.CONFIRMED,
    ]

    def _get_locked_reservation(self):
        reservation = self.get_object()

        return Reservation.objects.select_for_update().get(
            pk=reservation.pk
        )

    def _lock_rooms(self, room_ids):
        """
        قفل‌کردن اتاق‌ها با ترتیب ثابت برای کاهش احتمال deadlock.
        """
        room_ids = sorted(set(room_ids))

        if room_ids:
            list(
                Room.objects.select_for_update()
                .filter(pk__in=room_ids)
                .order_by("pk")
            )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)

        # ابتدا ورودی‌های اولیه را بررسی می‌کنیم تا شناسه اتاق معتبر باشد.
        serializer.initial_data

        room_id = request.data.get("room")

        if room_id is not None:
            try:
                room_id = int(room_id)
                self._lock_rooms([room_id])
            except (TypeError, ValueError):
                pass

        serializer.is_valid(raise_exception=True)

        self.perform_create(serializer)

        headers = self.get_success_headers(serializer.data)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
            headers=headers,
        )

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)

        reservation = self.get_object()

        # قفل رکورد رزرو برای جلوگیری از ویرایش هم‌زمان آن
        reservation = Reservation.objects.select_for_update().get(
            pk=reservation.pk
        )

        if reservation.status not in self.EDITABLE_STATUSES:
            return Response(
                {
                    "detail": (
                        "Only pending or confirmed reservations "
                        "can be edited."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        room_id = request.data.get("room", reservation.room_id)

        try:
            room_id = int(room_id)
        except (TypeError, ValueError):
            room_id = reservation.room_id

        # قفل اتاق قبلی و جدید قبل از اعتبارسنجی
        self._lock_rooms([reservation.room_id, room_id])

        serializer = self.get_serializer(
            reservation,
            data=request.data,
            partial=partial,
        )

        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)

        if getattr(reservation, "_prefetched_objects_cache", None):
            reservation._prefetched_objects_cache = {}

        return Response(serializer.data)

    def partial_update(self, request, *args, **kwargs):
        kwargs["partial"] = True
        return self.update(request, *args, **kwargs)

    @transaction.atomic
    def perform_create(self, serializer):
        reservation = serializer.save()

        room_number = reservation.room.number if reservation.room else ""

        create_timeline_event(
            title="Reservation Created",
            description=f"Reservation #{reservation.id} was created.",
            event_type="RESERVATION",
            room_number=room_number,
            actor=self.request.user,
        )

    def destroy(self, request, *args, **kwargs):
        return Response(
            {
                "detail": (
                    "Reservations cannot be deleted. "
                    "Cancel the reservation instead."
                )
            },
            status=status.HTTP_405_METHOD_NOT_ALLOWED,
        )

    @action(detail=True, methods=["post"], url_path="cancel")
    @transaction.atomic
    def cancel(self, request, pk=None):
        reservation = self._get_locked_reservation()

        if reservation.status not in self.EDITABLE_STATUSES:
            return Response(
                {
                    "detail": (
                        "Only pending or confirmed reservations "
                        "can be cancelled."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        reservation.status = Reservation.Status.CANCELLED
        reservation.save(update_fields=["status"])

        create_timeline_event(
            title="Reservation Cancelled",
            description=f"Reservation #{reservation.id} was cancelled.",
            event_type="RESERVATION",
            room_number=reservation.room.number,
            actor=request.user,
        )

        return Response(
            ReservationSerializer(reservation).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="confirm")
    @transaction.atomic
    def confirm(self, request, pk=None):
        reservation = self._get_locked_reservation()

        if reservation.status != Reservation.Status.PENDING:
            return Response(
                {"detail": "Only pending reservations can be confirmed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reservation.status = Reservation.Status.CONFIRMED
        reservation.save(update_fields=["status"])

        create_timeline_event(
            title="Reservation Confirmed",
            description=f"Reservation #{reservation.id} was confirmed.",
            event_type="RESERVATION",
            room_number=reservation.room.number,
            actor=request.user,
        )

        return Response(
            ReservationSerializer(reservation).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="check-in")
    @transaction.atomic
    def check_in(self, request, pk=None):
        reservation = self._get_locked_reservation()

        try:
            reservation.check_in_guest(actor=request.user)
        except (DjangoValidationError, ValidationError) as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            ReservationSerializer(reservation).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="check-out")
    @transaction.atomic
    def check_out(self, request, pk=None):
        reservation = self._get_locked_reservation()

        try:
            reservation.check_out_guest(actor=request.user)
        except (DjangoValidationError, ValidationError) as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            ReservationSerializer(reservation).data,
            status=status.HTTP_200_OK,
        )