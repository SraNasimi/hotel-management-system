from django.db import transaction, IntegrityError
from django.utils import timezone

from rest_framework import viewsets, status, serializers
from rest_framework.decorators import action
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.throttling import AnonRateThrottle
from rest_framework.views import APIView

from reservations.models import Reservation
from rooms.models import Room
from rooms.qr import validate_room_qr_token
from .models import Review
from .serializers import ReviewSerializer, PublicReviewSerializer

from users.permissions import IsManagerOrReception, IsStaffCanViewReviews
from users.models import User

from assets.models import Asset
from tasks.models import Task

from hotel_timeline.utils import create_timeline_event


class PublicReviewSubmissionSerializer(serializers.Serializer):
    room_id = serializers.IntegerField(min_value=1)
    qr_token = serializers.CharField(
        trim_whitespace=True,
        max_length=2000,
    )
    rating = serializers.ChoiceField(
        choices=Review.Rating.choices,
    )
    comment = serializers.CharField(
        max_length=2000,
        required=False,
        allow_blank=True,
        default="",
        trim_whitespace=True,
    )


class PublicReviewSubmissionView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AnonRateThrottle]

    def post(self, request):
        serializer = PublicReviewSubmissionSerializer(
            data=request.data,
        )
        serializer.is_valid(raise_exception=True)

        room_id = serializer.validated_data["room_id"]
        qr_token = serializer.validated_data["qr_token"]
        rating = serializer.validated_data["rating"]
        comment = serializer.validated_data["comment"]

        today = timezone.localdate()

        with transaction.atomic():
            room = Room.objects.select_for_update().filter(
                pk=room_id
            ).first()

            if room is None:
                return Response(
                    {"detail": "Room not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            if not room.is_active:
                return Response(
                    {"detail": "This room is inactive."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            # اعتبارسنجی توکن اختصاصی QR اتاق
            if not validate_room_qr_token(room, qr_token):
                return Response(
                    {"detail": "Invalid or expired room QR code."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            reservations = Reservation.objects.filter(
                room=room,
                status=Reservation.Status.CHECKED_IN,
                check_in__lte=today,
                check_out__gt=today,
            ).select_related("guest", "room")

            reservation = reservations.first()

            if reservation is None:
                return Response(
                    {
                        "detail": (
                            "Reviews can only be submitted "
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

            if Review.objects.filter(
                reservation=reservation,
            ).exists():
                return Response(
                    {
                        "detail": (
                            "A review has already been submitted "
                            "for this stay."
                        )
                    },
                    status=status.HTTP_409_CONFLICT,
                )

        try:
            # ایجاد Review در تراکنش مستقل برای مدیریت درخواست‌های هم‌زمان
            with transaction.atomic():
                review = Review.objects.create(
                    guest=reservation.guest,
                    reservation=reservation,
                    room=reservation.room,
                    rating=rating,
                    comment=comment,
                    is_published=True,
                )

        except IntegrityError:
            return Response(
                {
                    "detail": "A review has already been submitted for this reservation."
                },
                status=status.HTTP_409_CONFLICT,
            )

        return Response(
            {
                "detail": "Your review has been submitted.",
                "review_id": review.id,
            },
            status=status.HTTP_201_CREATED,
        )


class ReviewReplySerializer(serializers.Serializer):
    staff_reply = serializers.CharField(
        max_length=2000,
        required=True,
        allow_blank=False,
        trim_whitespace=True,
    )

    def to_internal_value(self, data):
        if isinstance(data, dict) and "staff_reply" in data:
            if not isinstance(data["staff_reply"], str):
                raise serializers.ValidationError({
                    "staff_reply": "Reply must be a text value."
                })

        return super().to_internal_value(data)


class ReviewViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Review.objects.all().order_by("-created_at", "-id")
    serializer_class = ReviewSerializer
    permission_classes = [IsStaffCanViewReviews]

    def get_queryset(self):
        queryset = super().get_queryset()
        room_id = self.request.query_params.get("room")

        if room_id:
            queryset = queryset.filter(room_id=room_id)

        return queryset

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def reply(self, request, pk=None):
        review = self.get_object()

        serializer = ReviewReplySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        reply_text = serializer.validated_data["staff_reply"]

        review.staff_reply = reply_text
        review.replied_at = timezone.now()

        review.save(
            update_fields=["staff_reply", "replied_at"]
        )

        room_number = review.room.number if review.room else ""

        create_timeline_event(
            title="Review Replied",
            description=(
                f"Staff replied to the review from {review.guest}."
            ),
            event_type="REVIEW",
            room_number=room_number,
            actor=request.user,
        )

        return Response(
            ReviewSerializer(review).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"])
    @transaction.atomic
    def create_task(self, request, pk=None):
        review = self.get_object()

        raw_title = request.data.get("title", "")

        if not isinstance(raw_title, str):
            return Response(
                {"detail": "Task title must be a text value."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        title = raw_title.strip()
        raw_description = request.data.get("description", "")

        if not isinstance(raw_description, str):
            return Response(
                {"detail": "Task description must be a text value."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        description = raw_description.strip()
        assigned_to_id = request.data.get("assigned_to")
        asset_id = request.data.get("asset")
        skill_id = request.data.get("skill")
        priority = request.data.get(
            "priority",
            Task.Priority.MEDIUM,
        )

        valid_priorities = {
            Task.Priority.LOW,
            Task.Priority.MEDIUM,
            Task.Priority.HIGH,
            Task.Priority.URGENT,
        }

        if not title:
            return Response(
                {"detail": "Task title is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not assigned_to_id:
            return Response(
                {"detail": "Task assignee is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not isinstance(priority, str) or priority not in valid_priorities:
            return Response(
                {"detail": "Invalid task priority."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            assigned_to = User.objects.get(
                id=assigned_to_id,
                is_active=True,
                role__in=[
                    User.Role.HOUSEKEEPING,
                    User.Role.MAINTENANCE,
                    User.Role.INVENTORY,
                ],
            )
        except (User.DoesNotExist, ValueError, TypeError):
            return Response(
                {
                    "detail": (
                        "Selected employee does not exist "
                        "or is inactive."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        asset = None

        if asset_id not in (None, ""):
            try:
                asset = Asset.objects.get(id=asset_id)
            except (Asset.DoesNotExist, ValueError, TypeError):
                return Response(
                    {"detail": "Selected asset does not exist."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not review.room_id:
                return Response(
                    {
                        "detail": (
                            "An asset can only be selected when "
                            "the review is linked to a room."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if asset.room_id != review.room_id:
                return Response(
                    {
                        "detail": (
                            "Selected asset does not belong "
                            "to the review's room."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        skill = None

        if skill_id not in (None, ""):
            try:
                from users.models import MaintenanceSkill

                skill = MaintenanceSkill.objects.get(id=skill_id)

            except (MaintenanceSkill.DoesNotExist, ValueError, TypeError):
                return Response(
                    {
                        "detail": (
                            "Selected maintenance skill does not exist."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if assigned_to.role != User.Role.MAINTENANCE:
                return Response(
                    {
                        "detail": (
                            "A maintenance skill can only be assigned "
                            "to a maintenance employee."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if not skill.employees.filter(id=assigned_to.id).exists():
                return Response(
                    {
                        "detail": (
                            "The selected employee does not have "
                            "the selected maintenance skill."
                        )
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

        task = Task.objects.create(
            title=title,
            description=description,
            review=review,
            asset=asset,
            skill=skill,
            assigned_to=assigned_to,
            created_by=request.user,
            priority=priority,
        )

        room_number = review.room.number if review.room else ""

        create_timeline_event(
            title="Task Created from Review",
            description=(
                f"Task '{task.title}' was created from a guest review."
            ),
            event_type="TASK",
            room_number=room_number,
            actor=request.user,
        )

        return Response(
            {
                "id": task.id,
                "title": task.title,
                "description": task.description,
                "review": task.review_id,
                "asset": task.asset_id,
                "skill": task.skill_id,
                "assigned_to": task.assigned_to_id,
                "created_by": task.created_by_id,
                "priority": task.priority,
                "status": task.status,
            },
            status=status.HTTP_201_CREATED,
        )


class PublicReviewViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = PublicReviewSerializer
    permission_classes = []

    def get_queryset(self):
        room_id = self.request.query_params.get("room")

        queryset = Review.objects.filter(
            is_published=True
        ).order_by("-created_at", "-id")

        if room_id:
            queryset = queryset.filter(room_id=room_id)

        return queryset