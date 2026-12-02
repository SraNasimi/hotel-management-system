
from django.db import transaction
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError

from .models import Reservation
from .serializers import ReservationSerializer
from guests.models import Guest
from guests.serializers import GuestSerializer
from rooms.models import Room, RoomMaintenancePeriod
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

    def _resolve_guest(self, guest_data):
        """
        Find an existing guest by national ID or by
        first name, last name, and phone.

        Create a new guest if no match is found.
        Existing guest information is never overwritten.
        """
        guest_serializer = GuestSerializer(data=guest_data)
        guest_serializer.is_valid(raise_exception=True)

        validated_data = guest_serializer.validated_data

        national_id = validated_data.get("national_id", "").strip()

        if national_id:
            matching_guests = Guest.objects.filter(
                national_id=national_id
            )
        else:
            matching_guests = Guest.objects.filter(
                first_name=validated_data["first_name"],
                last_name=validated_data["last_name"],
                phone=validated_data["phone"],
            )

        matching_count = matching_guests.count()

        if matching_count > 1:
            raise ValidationError({
                "guest_data": (
                    "Multiple matching guest records were found. "
                    "Please verify the guest information."
                )
            })

        if matching_count == 1:
            return matching_guests.first()

        return guest_serializer.save()

    def _get_locked_reservation(self):
        """
        Lock the reservation for operations that only modify
        reservation data and do not need a room lock.
        """
        reservation = self.get_object()

        return Reservation.objects.select_for_update().get(
            pk=reservation.pk
        )

    def _lock_rooms(self, room_ids):
        """
        Lock rooms in a fixed ascending primary-key order.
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
        payload = request.data.copy()

        guest_data = payload.pop("guest_data", None)

        if guest_data is not None:
            if payload.get("guest") is not None:
                raise ValidationError({
                    "guest": (
                        "Provide either an existing guest ID "
                        "or guest details, not both."
                    )
                })

            if not isinstance(guest_data, dict):
                raise ValidationError({
                    "guest_data": "Guest details must be an object."
                })

            guest = self._resolve_guest(guest_data)
            payload["guest"] = guest.pk

        room_id = payload.get("room")

        if room_id is not None:
            try:
                room_id = int(room_id)
                self._lock_rooms([room_id])
            except (TypeError, ValueError):
                pass

        serializer = self.get_serializer(data=payload)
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

        # Read the reservation without locking it first.
        initial_reservation = self.get_object()
        old_room_id = initial_reservation.room_id

        # Determine the requested room.
        requested_room_id = request.data.get(
            "room",
            old_room_id,
        )

        try:
            requested_room_id = int(requested_room_id)
        except (TypeError, ValueError):
            # Let the serializer handle invalid room values.
            requested_room_id = old_room_id

        # Lock all involved rooms in a consistent order.
        self._lock_rooms([
            old_room_id,
            requested_room_id,
        ])

        # Lock the reservation after locking its rooms.
        reservation = (
            Reservation.objects
            .select_for_update()
            .get(pk=initial_reservation.pk)
        )

        # Detect a concurrent room change.
        if reservation.room_id != old_room_id:
            raise ValidationError({
                "detail": (
                    "The reservation room was changed by another operation. "
                    "Please refresh and try again."
                )
            })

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

        room_number = (
            reservation.room.number
            if reservation.room
            else ""
        )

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
        # دریافت رزرو برای مشخص شدن اتاق مربوط به آن
        initial_reservation = self.get_object()
        initial_room_id = initial_reservation.room_id

        # قفل‌گذاری ابتدا روی اتاق و سپس روی رزرو
        self._lock_rooms([initial_room_id])

        reservation = Reservation.objects.select_for_update().get(
            pk=initial_reservation.pk
        )

        # بررسی اینکه اتاق رزرو هم‌زمان توسط درخواست دیگری تغییر نکرده باشد
        if reservation.room_id != initial_room_id:
            return Response(
                {"detail": "Reservation room changed. Please try again."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # فقط رزروهای در انتظار تأیید امکان تأیید دارند
        if reservation.status != Reservation.Status.PENDING:
            return Response(
                {"detail": "Only pending reservations can be confirmed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # بررسی تداخل بازه اقامت با دوره‌های تعمیر فعال یا برنامه‌ریزی‌شده
        overlapping_maintenance = RoomMaintenancePeriod.objects.filter(
            room_id=reservation.room_id,
            status__in=[
                RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
            ],
            start_date__lt=reservation.check_out,
            expected_end_date__gte=reservation.check_in,
        )

        # جلوگیری از تأیید رزرو در صورت وجود تداخل با تعمیرات
        if overlapping_maintenance.exists():
            return Response(
                {
                    "detail": (
                        "This reservation overlaps with a scheduled "
                        "or active maintenance period."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # تأیید رزرو پس از عبور از تمام بررسی‌ها
        reservation.status = Reservation.Status.CONFIRMED
        reservation.save(update_fields=["status"])

        # ثبت رویداد تأیید رزرو در Timeline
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
        # The model method handles room-first locking.
        reservation = self.get_object()

        try:
            reservation.check_in_guest(actor=request.user)

        except DjangoValidationError as error:
            return Response(
                {"detail": error.messages},
                status=status.HTTP_400_BAD_REQUEST,
            )

        except ValidationError as error:
            return Response(
                error.detail,
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            self.get_serializer(reservation).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="check-out")
    @transaction.atomic
    def check_out(self, request, pk=None):
        # The model method handles room-first locking.
        reservation = self.get_object()

        try:
            reservation.check_out_guest(actor=request.user)

        except DjangoValidationError as error:
            return Response(
                {"detail": error.messages},
                status=status.HTTP_400_BAD_REQUEST,
            )

        except ValidationError as error:
            return Response(
                error.detail,
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            self.get_serializer(reservation).data,
            status=status.HTTP_200_OK,
        )