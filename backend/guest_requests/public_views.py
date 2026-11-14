from django.db import transaction
from django.utils import timezone

from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from reservations.models import Reservation
from rooms.models import Room
from rooms.qr import validate_room_qr_token

from .models import GuestRequest


class PublicGuestRequestSerializer(serializers.Serializer):
    room_id = serializers.IntegerField()

    qr_token = serializers.CharField(
        trim_whitespace=True,
        max_length=2000,
    )

    request_type = serializers.ChoiceField(
        choices=GuestRequest.RequestType.choices
    )

    description = serializers.CharField(
        max_length=2000,
        trim_whitespace=True,
    )


class GuestRequestTrackingSerializer(serializers.ModelSerializer):
    request_type_display = serializers.CharField(
        source="get_request_type_display",
        read_only=True,
    )

    status_display = serializers.CharField(
        source="get_status_display",
        read_only=True,
    )

    class Meta:
        model = GuestRequest
        fields = [
            "tracking_code",
            "request_type_display",
            "description",
            "status_display",
            "created_at",
            "completed_at",
        ]


class PublicGuestRequestView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]

    def post(self, request):
        serializer = PublicGuestRequestSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        room_id = serializer.validated_data["room_id"]
        qr_token = serializer.validated_data["qr_token"]
        request_type = serializer.validated_data["request_type"]
        description = serializer.validated_data["description"]

        if not description:
            return Response(
                {
                    "detail": (
                        "Please enter a request description."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        today = timezone.localdate()

        with transaction.atomic():
            room = (
                Room.objects
                .select_for_update()
                .filter(pk=room_id)
                .first()
            )

            if room is None:
                return Response(
                    {"detail": "Room not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if not room.is_active:
                return Response(
                    {"detail": "This room is not active."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            if not validate_room_qr_token(room, qr_token):
                return Response(
                    {
                        "detail": (
                            "Invalid or expired room QR code."
                        )
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )

            active_reservations = list(
                Reservation.objects
                .select_for_update()
                .filter(
                    room=room,
                    status=Reservation.Status.CHECKED_IN,
                    check_in__lte=today,
                    check_out__gt=today,
                )
                .order_by("pk")[:2]
            )

            if not active_reservations:
                return Response(
                    {
                        "detail": (
                            "Guest requests are only available "
                            "during an active stay."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if len(active_reservations) > 1:
                return Response(
                    {
                        "detail": (
                            "Multiple active stays were found. "
                            "Please contact reception."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            reservation = active_reservations[0]

            guest_request = GuestRequest.objects.create(
                guest=reservation.guest,
                room=room,
                reservation=reservation,
                request_type=request_type,
                description=description,
                priority=GuestRequest.Priority.MEDIUM,
            )

        return Response(
            {
                "detail": "Your request has been submitted.",
                "request_id": guest_request.id,
                "tracking_code": guest_request.tracking_code,
            },
            status=status.HTTP_201_CREATED,
        )


class PublicGuestRequestTrackingView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]

    def get(self, request, tracking_code=None, *args, **kwargs):
        code = (
            tracking_code
            or request.query_params.get("tracking_code")
        )

        if not code:
            return Response(
                {"detail": "Tracking code is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        today = timezone.localdate()

        guest_request = (
            GuestRequest.objects
            .select_related("reservation")
            .filter(
                tracking_code=code,
                reservation__isnull=False,
                reservation__status=Reservation.Status.CHECKED_IN,
                reservation__check_in__lte=today,
                reservation__check_out__gt=today,
            )
            .first()
        )

        if guest_request is None:
            return Response(
                {
                    "detail": (
                        "Request not found or the stay "
                        "is no longer active."
                    )
                },
                status=status.HTTP_404_NOT_FOUND,
            )

        result = GuestRequestTrackingSerializer(guest_request)

        return Response(
            result.data,
            status=status.HTTP_200_OK,
        )