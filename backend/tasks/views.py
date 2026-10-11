from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

from .models import Task
from .serializers import TaskSerializer

class TaskPermission(BasePermission):
    """
    Only managers can access and manage tasks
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
            return obj.created_by_id == user.id

        return obj.assigned_to_id == user.id

class TaskViewSet(viewsets.ModelViewSet):
    serializer_class = TaskSerializer
    permission_classes = [TaskPermission]

    def get_queryset(self):
        user = self.request.user

        if not user or not user.is_authenticated:
            return Task.objects.none()

        if user.role == "MANAGER":
            return Task.objects.all().order_by("-created_at", "-id")

        if user.role == "RECEPTION":
            return Task.objects.filter(
                created_by=user
            ).order_by("-created_at", "-id")

        return Task.objects.filter(
            assigned_to=user
        ).order_by("-created_at", "-id")
   
    def perform_create(self, serializer):
        if self.request.user.role not in ["MANAGER", "RECEPTION"]:
            raise PermissionDenied(
                "Only managers and reception staff can create tasks."
            )

        serializer.save(created_by=self.request.user)

    def perform_update(self, serializer):
        task = self.get_object()

        if task.status == Task.Status.COMPLETED:
            raise PermissionDenied(
                "Completed tasks cannot be edited."
            )

        if self.request.user.role != "MANAGER":
            allowed_fields = {"status"}
            changed_fields = set(self.request.data.keys())

            if not changed_fields.issubset(allowed_fields):
                raise PermissionDenied(
                    "Employees can only update task status."
                )

        new_status = self.request.data.get("status")

        if (
            new_status == Task.Status.COMPLETED
            and task.status != Task.Status.COMPLETED
        ):
            task.complete_task(actor=self.request.user)
        else:
            serializer.save()

    def perform_destroy(self, instance):
        if instance.status == Task.Status.COMPLETED:
            raise PermissionDenied(
                "Completed tasks cannot be deleted."
            )

        instance.delete()

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        task = self.get_object()

        if (
            request.user.role != "MANAGER"
            and task.assigned_to_id != request.user.id
        ):
            raise PermissionDenied(
                "You can only complete tasks assigned to you."
            )

        if task.status != Task.Status.COMPLETED:
            task.complete_task(actor=request.user)

        return Response(TaskSerializer(task).data)