
from django.db import transaction

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import ValidationError
from django.core.exceptions import ValidationError as DjangoValidationError

from .models import Reservation
from .serializers import ReservationSerializer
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

    def update(self, request, *args, **kwargs):
        reservation = self.get_object()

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

        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        reservation = self.get_object()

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

        return super().partial_update(request, *args, **kwargs)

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