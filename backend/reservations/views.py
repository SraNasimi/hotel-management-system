from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from .models import Reservation
from .serializers import ReservationSerializer
from users.permissions import IsManagerOrReception
from hotel_timeline.utils import create_timeline_event

class ReservationViewSet(viewsets.ModelViewSet):
    queryset = Reservation.objects.all().order_by("-created_at", "-id")
    serializer_class = ReservationSerializer
    permission_classes = [IsManagerOrReception]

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

    @action(detail=True, methods=["post"], url_path="check-in")
    def check_in(self, request, pk=None):
        reservation = self.get_object()

        try:
            reservation.check_in_guest(actor=request.user)
        except Exception as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )
        return Response(
            ReservationSerializer(reservation).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="confirm")
    def confirm(self, request, pk=None):
        reservation = self.get_object()

        if reservation.status != Reservation.Status.PENDING:
            return Response(
                {"detail": "Only pending reservations can be confirmed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        reservation.status = Reservation.Status.CONFIRMED
        reservation.save()
        room_number = reservation.room.number if reservation.room else ""

        create_timeline_event(
            title="Reservation Confirmed",
            description=f"Reservation #{reservation.id} was confirmed.",
            event_type="RESERVATION",
            room_number=room_number,
            actor=request.user,
        )

        return Response(
            ReservationSerializer(reservation).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="check-out")
    def check_out(self, request, pk=None):
        reservation = self.get_object()

        try:
            reservation.check_out_guest(actor=request.user)
        except Exception as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            ReservationSerializer(reservation).data,
            status=status.HTTP_200_OK,
        )
    