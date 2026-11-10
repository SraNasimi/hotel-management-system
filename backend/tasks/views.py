from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

from .models import Task
from .serializers import TaskSerializer
from django.db import transaction

class TaskPermission(BasePermission):
    """
    Restrict task access according to the user's role and assignment.
    """

    allowed_roles = {
        "MANAGER",
        "RECEPTION",
        "HOUSEKEEPING",
        "MAINTENANCE",
        "INVENTORY",
    }

    def has_permission(self, request, view):
        user = request.user

        return bool(
            user
            and user.is_authenticated
            and user.role in self.allowed_roles
        )

    def has_object_permission(self, request, view, obj):
        user = request.user

        if user.role == "MANAGER":
            return True

        if user.role == "RECEPTION":
            return (
                obj.created_by_id == user.id
                and obj.review_id is not None
                and obj.asset_id is not None
                and obj.skill_id is not None
            )

        return obj.assigned_to_id == user.id

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [TaskPermission]

    def get_queryset(self):
        user = self.request.user

        if not user or not user.is_authenticated:
            return Task.objects.none()

        if user.role == "MANAGER":
            return Task.objects.all().order_by(
                "-created_at",
                "-id",
            )

        if user.role == "RECEPTION":
            return Task.objects.filter(
                created_by=user,
                review__isnull=False,
                asset__isnull=False,
                skill__isnull=False,
            ).order_by("-created_at", "-id")

        return Task.objects.filter(
            assigned_to=user
        ).order_by("-created_at", "-id")

    def perform_create(self, serializer):
        if self.request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can create tasks through this endpoint."
            )

        serializer.save(created_by=self.request.user)

    @transaction.atomic
    def perform_update(self, serializer):
        task = self.get_object()
        user = self.request.user

        # جلوگیری از ویرایش وظایف تکمیل‌شده یا لغوشده
        if task.status in [
            Task.Status.COMPLETED,
            Task.Status.CANCELLED,
        ]:
            raise PermissionDenied(
                "Completed or cancelled tasks cannot be edited."
            )

        # جلوگیری از ویرایش وظایف توسط کارمند پذیرش
        if user.role == "RECEPTION":
            raise PermissionDenied(
                "Reception staff cannot update tasks."
            )

        new_status = self.request.data.get("status")

        # بررسی تغییر وضعیت توسط مدیر
        if user.role == "MANAGER":

            if new_status is not None:
                allowed_transitions = {
                    Task.Status.PENDING: [
                        Task.Status.IN_PROGRESS,
                        Task.Status.CANCELLED,
                    ],
                    Task.Status.IN_PROGRESS: [
                        Task.Status.COMPLETED,
                        Task.Status.CANCELLED,
                    ],
                }

                allowed_statuses = allowed_transitions.get(
                    task.status,
                    [],
                )

                if new_status not in allowed_statuses:
                    raise PermissionDenied(
                        "Invalid task status transition."
                    )

        # بررسی محدودیت تغییرات توسط کارکنان
        else:
            changed_fields = set(self.request.data.keys())

            if not changed_fields.issubset({"status"}):
                raise PermissionDenied(
                    "Employees can only update task status."
                )

            allowed_transitions = {
                Task.Status.PENDING: Task.Status.IN_PROGRESS,
                Task.Status.IN_PROGRESS: Task.Status.COMPLETED,
            }

            expected_status = allowed_transitions.get(task.status)

            if new_status != expected_status:
                raise PermissionDenied(
                    "You can only start pending tasks or complete in-progress tasks."
                )

        # ذخیره تغییرات وظیفه و ثبت تکمیل و رویداد تایم‌لاین
        if new_status == Task.Status.COMPLETED:
            task = serializer.save()
            task.complete_task(actor=user)
        else:
            serializer.save()

        # جلوگیری از حذف وظایف برای حفظ سوابق و تاریخچه سیستم
    def perform_destroy(self, instance):
        raise PermissionDenied(
            "Tasks cannot be deleted. Managers can cancel active tasks."
        )
    
    @action(detail=True, methods=["post"])
    @transaction.atomic
    def complete(self, request, pk=None):
        task = self.get_object()

        if request.user.role == "RECEPTION":
            raise PermissionDenied(
                "Reception staff cannot complete tasks."
            )

        if (
            request.user.role != "MANAGER"
            and task.assigned_to_id != request.user.id
        ):
            raise PermissionDenied(
                "You can only complete tasks assigned to you."
            )

        if task.status == Task.Status.COMPLETED:
            return Response(TaskSerializer(task).data)

        if task.status != Task.Status.IN_PROGRESS:
            raise PermissionDenied(
                "Only in-progress tasks can be completed."
            )

        task.complete_task(actor=request.user)

        return Response(TaskSerializer(task).data)