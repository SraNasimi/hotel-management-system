
from uuid import uuid4

from django.db import transaction

from rest_framework import status, viewsets, mixins
from rest_framework.exceptions import PermissionDenied
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Room
from .serializers import RoomSerializer, PublicRoomSerializer
from .qr import create_room_qr_token, validate_room_qr_token
from users.permissions import (
    IsStaffCanViewRooms,
    IsManagerOrReception,
    IsManager,
)


class RoomViewSet(viewsets.ModelViewSet):
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = [IsStaffCanViewRooms]

    # دریافت توکن QR یا تولید توکن جدید و ابطال توکن قبلی
    @action(
        detail=True,
        methods=["get", "post"],
        url_path="qr-token",
        permission_classes=[IsManagerOrReception],
    )
    @transaction.atomic
    def qr_token(self, request, pk=None):
        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        if not room.is_active:
            raise PermissionDenied(
                "QR code is unavailable for inactive rooms."
            )

        if request.method == "POST":
            room.qr_nonce = uuid4()
            room.save(update_fields=["qr_nonce"])

        token = create_room_qr_token(room)

        return Response(
            {
                "room_id": room.pk,
                "qr_token": token,
            },
            status=status.HTTP_200_OK,
        )

    # غیرفعال‌سازی اتاق توسط مدیر
    @action(
        detail=True,
        methods=["post"],
        url_path="deactivate",
        permission_classes=[IsManager],
    )
    @transaction.atomic
    def deactivate(self, request, pk=None):
        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        # جلوگیری از غیرفعال‌سازی اتاقی که مهمان در آن اقامت دارد
        from reservations.models import Reservation

        active_reservation = Reservation.objects.filter(
            room=room,
            status=Reservation.Status.CHECKED_IN,
        ).exists()

        if active_reservation:
            return Response(
                {
                    "detail": (
                        "A room with an active checked-in "
                        "reservation cannot be deactivated."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not room.is_active:
            return Response(
                {"detail": "Room is already inactive."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        room.is_active = False
        room.save(update_fields=["is_active"])

        return Response(
            RoomSerializer(room).data,
            status=status.HTTP_200_OK,
        )

    # فعال‌سازی مجدد اتاق توسط مدیر
    @action(
        detail=True,
        methods=["post"],
        url_path="activate",
        permission_classes=[IsManager],
    )
    @transaction.atomic
    def activate(self, request, pk=None):
        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        if room.is_active:
            return Response(
                {"detail": "Room is already active."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        room.is_active = True
        room.save(update_fields=["is_active"])

        return Response(
            RoomSerializer(room).data,
            status=status.HTTP_200_OK,
        )


class PublicRoomViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    queryset = Room.objects.all().order_by("number")
    serializer_class = PublicRoomSerializer
    permission_classes = []

    @transaction.atomic
    def get_object(self):
        room = super().get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        if not room.is_active:
            raise PermissionDenied(
                "This room is inactive."
            )

        token = self.request.query_params.get("token")

        if not validate_room_qr_token(room, token):
            raise PermissionDenied("Invalid or expired room QR code.")

        return room