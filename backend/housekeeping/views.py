from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied

from .models import HousekeepingTask, HousekeepingChecklistItem
from .serializers import (
    HousekeepingTaskSerializer,
    HousekeepingChecklistItemSerializer,
)
from users.permissions import IsManagerOrHousekeeping

from notifications.models import Notification
from notifications.services import notify_user

from hotel_timeline.utils import create_timeline_event
from django.db.models import Q


class HousekeepingTaskViewSet(viewsets.ModelViewSet):
    queryset = HousekeepingTask.objects.all().order_by(
        "-created_at",
        "-id"
    )
    serializer_class = HousekeepingTaskSerializer
    permission_classes = [IsManagerOrHousekeeping]

    def get_queryset(self):
        queryset = super().get_queryset()

        if self.request.user.role == "HOUSEKEEPING":
            queryset = queryset.filter(
                Q(assigned_to=self.request.user)
                | Q(assigned_to__isnull=True)
            )

        return queryset

    # Only managers can edit housekeeping tasks.
    def update(self, request, *args, **kwargs):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can edit housekeeping tasks."
            )

        return super().update(request, *args, **kwargs)

    def partial_update(self, request, *args, **kwargs):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can edit housekeeping tasks."
            )

        return super().partial_update(request, *args, **kwargs)

    # Create housekeeping tasks.
    def perform_create(self, serializer):
        if self.request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can create housekeeping tasks."
            )

        task = serializer.save()

        # Timeline: Created
        create_timeline_event(
            title="Housekeeping Created",
            description=(
                f"Housekeeping task for Room {task.room.number} "
                f"was created."
            ),
            event_type="HOUSEKEEPING",
            room_number=task.room.number,
            actor=self.request.user,
        )

        # Assignment + Notification
        if task.assigned_to:
            employee_name = (
                task.assigned_to.get_full_name()
                or task.assigned_to.username
            )

            create_timeline_event(
                title="Housekeeping Assigned",
                description=(
                    f"Housekeeping task for Room {task.room.number} "
                    f"was assigned to {employee_name}."
                ),
                event_type="HOUSEKEEPING",
                room_number=task.room.number,
                actor=self.request.user,
            )

            notify_user(
                title="Housekeeping Assignment",
                message=(
                    f"New housekeeping task assigned to you: "
                    f"Room {task.room.number}"
                ),
                notification_type=(
                    Notification.NotificationType.HOUSEKEEPING
                ),
                user=task.assigned_to,
            )

    # Start a housekeeping task.
    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
            task = self.get_object()

            if task.status != HousekeepingTask.Status.PENDING:
                return Response(
                    {"detail": "Only pending tasks can be started."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            if (
                request.user.role == "HOUSEKEEPING"
                and task.assigned_to
                and task.assigned_to != request.user
            ):
                raise PermissionDenied(
                    "You can only start tasks assigned to you."
                )

            # Automatically assign an unassigned task to the
            # housekeeping employee who starts it.
            if (
                request.user.role == "HOUSEKEEPING"
                and task.assigned_to is None
            ):
                task.assigned_to = request.user

            task.status = HousekeepingTask.Status.IN_PROGRESS
            task.save(
                actor=request.user,
                update_fields=["status", "assigned_to"],
            )

            return Response(
                HousekeepingTaskSerializer(task).data,
                status=status.HTTP_200_OK,
            )

    # Complete a housekeeping task.
    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        task = self.get_object()

        if task.status != HousekeepingTask.Status.IN_PROGRESS:
            return Response(
                {
                    "detail": (
                        "Only in-progress tasks can be completed."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (
            request.user.role == "HOUSEKEEPING"
            and task.assigned_to != request.user
        ):
            raise PermissionDenied(
                "You can only complete tasks assigned to you."
            )

        # All checklist items must be completed first.
        if task.checklist_items.filter(
            is_completed=False
        ).exists():
            return Response(
                {
                    "detail": (
                        "All housekeeping checklist items "
                        "must be completed first."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        task.complete_task(actor=request.user)

        return Response(
            HousekeepingTaskSerializer(task).data,
            status=status.HTTP_200_OK,
        )

    # Only managers can add checklist items.
    @action(
        detail=True,
        methods=["post"],
        url_path="checklist"
    )
    def add_checklist_item(self, request, pk=None):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can add checklist items."
            )

        task = self.get_object()

        serializer = HousekeepingChecklistItemSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        serializer.save(task=task)

        return Response(
            HousekeepingTaskSerializer(task).data,
            status=status.HTTP_201_CREATED,
        )

    @action(
            detail=True,
            methods=["post"],
            url_path="checklist/(?P<item_id>[^/.]+)/complete"
        )
    def complete_checklist_item(
            self,
            request,
            pk=None,
            item_id=None
        ):
            task = self.get_object()

            # Only managers and housekeeping employees can complete items.
            if request.user.role not in ["MANAGER", "HOUSEKEEPING"]:
                raise PermissionDenied(
                    "You are not allowed to complete checklist items."
                )

            # Housekeeping can only complete items assigned to them.
            if (
                request.user.role == "HOUSEKEEPING"
                and task.assigned_to_id != request.user.id
            ):
                raise PermissionDenied(
                    "You can only complete checklist items "
                    "for tasks assigned to you."
                )

            # Completed tasks cannot be modified.
            if task.status == HousekeepingTask.Status.COMPLETED:
                raise PermissionDenied(
                    "Checklist items of completed tasks cannot be changed."
                )

            try:
                item = task.checklist_items.get(
                    pk=item_id
                )
            except HousekeepingChecklistItem.DoesNotExist:
                return Response(
                    {"detail": "Checklist item not found."},
                    status=status.HTTP_404_NOT_FOUND,
                )

            # Prevent repeated completion.
            if item.is_completed:
                return Response(
                    {"detail": "This checklist item is already completed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            item.mark_completed(request.user)

            return Response(
                HousekeepingChecklistItemSerializer(item).data,
                status=status.HTTP_200_OK,
            )

    # Only managers can delete tasks.
    # Completed tasks cannot be deleted by anyone.
    def perform_destroy(self, instance):
        if self.request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can delete housekeeping tasks."
            )

        if instance.status == HousekeepingTask.Status.COMPLETED:
            raise PermissionDenied(
                "Completed housekeeping tasks cannot be deleted."
            )

        instance.delete()