
from django.db import transaction
from django.utils import timezone

from rest_framework import serializers, status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from reservations.models import Reservation
from rooms.models import Room
from .models import GuestRequest


class PublicGuestRequestSerializer(serializers.Serializer):
    room_id = serializers.IntegerField()
    request_type = serializers.ChoiceField(
        choices=GuestRequest.RequestType.choices
    )
    description = serializers.CharField(
        max_length=2000,
        trim_whitespace=True,
    )


class PublicGuestRequestView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]

    def post(self, request):
        serializer = PublicGuestRequestSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        room_id = serializer.validated_data["room_id"]
        request_type = serializer.validated_data["request_type"]
        description = serializer.validated_data["description"]

        if not description:
            return Response(
                {"detail": "Please enter a request description."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        today = timezone.localdate()

        with transaction.atomic():
            room = Room.objects.filter(pk=room_id).first()

            if room is None:
                return Response(
                    {"detail": "Room not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            reservations = Reservation.objects.filter(
                room=room,
                status=Reservation.Status.CHECKED_IN,
                check_in__lte=today,
                check_out__gt=today,
            ).select_related("guest")

            reservation = reservations.first()

            if reservation is None:
                return Response(
                    {
                        "detail": (
                            "Guest requests are only available "
                            "during an active stay."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if reservations.count() > 1:
                return Response(
                    {
                        "detail": (
                            "Multiple active stays were found. "
                            "Please contact reception."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )

            guest_request = GuestRequest.objects.create(
                guest=reservation.guest,
                room=room,
                request_type=request_type,
                description=description,
                priority=GuestRequest.Priority.MEDIUM,
            )

        return Response(
            {
                "detail": "Your request has been submitted.",
                "request_id": guest_request.id,
            },
            status=status.HTTP_201_CREATED,
        )
