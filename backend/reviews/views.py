from django.utils import timezone

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Review
from .serializers import ReviewSerializer, PublicReviewSerializer
from users.permissions import IsManagerOrReception
from tasks.models import Task
from users.models import User
from hotel_timeline.utils import create_timeline_event


class ReviewViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Review.objects.all().order_by("-created_at", "-id")
    serializer_class = ReviewSerializer
    permission_classes = [IsManagerOrReception]

    @action(detail=True, methods=["post"])
    def reply(self, request, pk=None):
        review = self.get_object()

        reply_text = request.data.get("staff_reply", "").strip()

        if not reply_text:
            return Response(
                {"detail": "Reply cannot be empty."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        review.staff_reply = reply_text
        review.replied_at = timezone.now()
        review.save(update_fields=["staff_reply", "replied_at"])

        room_number = review.room.number if review.room else ""

        create_timeline_event(
            title="Review Replied",
            description=f"Staff replied to the review from {review.guest}.",
            event_type="REVIEW",
            room_number=room_number,
            actor=request.user,
        )

        return Response(
            ReviewSerializer(review).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"])
    def create_task(self, request, pk=None):
        review = self.get_object()

        title = request.data.get("title", "").strip()
        description = request.data.get("description", "").strip()
        assigned_to_id = request.data.get("assigned_to")
        priority = request.data.get("priority", Task.Priority.MEDIUM)

        valid_priorities = {
            Task.Priority.LOW,
            Task.Priority.MEDIUM,
            Task.Priority.HIGH,
            Task.Priority.URGENT,
        }

        if priority not in valid_priorities:
            return Response(
                {"detail": "Invalid task priority."},
                status=status.HTTP_400_BAD_REQUEST,
            )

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

        try:
            assigned_to = User.objects.get(
                id=assigned_to_id,
                is_active=True,
                role__in=[
                    "HOUSEKEEPING",
                    "MAINTENANCE",
                    "INVENTORY",
                ],
            )
        except User.DoesNotExist:
            return Response(
                {
                    "detail": (
                        "Selected employee does not exist or is inactive."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        task = Task.objects.create(
            title=title,
            description=description,
            review=review,
            assigned_to=assigned_to,
            created_by=request.user,
            priority=priority,
        )

        room_number = review.room.number if review.room else ""

        create_timeline_event(
            title="Task Created from Review",
            description=f"Task '{task.title}' was created from a guest review.",
            event_type="TASK",
            room_number=room_number,
            actor=request.user,
        )
        return Response(
            {
                "id": task.id,
                "title": task.title,
                "review": task.review_id,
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