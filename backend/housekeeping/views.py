from django.shortcuts import render

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import HousekeepingTask
from .serializers import HousekeepingTaskSerializer
from users.permissions import IsManagerOrHousekeeping


class HousekeepingTaskViewSet(viewsets.ModelViewSet):
    queryset = HousekeepingTask.objects.all().order_by("-created_at", "-id")
    serializer_class = HousekeepingTaskSerializer
    permission_classes = [IsManagerOrHousekeeping]

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        task = self.get_object()

        if task.status != HousekeepingTask.Status.PENDING:
            return Response(
                {"detail": "Only pending tasks can be started."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        task.status = HousekeepingTask.Status.IN_PROGRESS
        task.save()

        return Response(
            HousekeepingTaskSerializer(task).data,
            status=status.HTTP_200_OK,
        )
    
    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        task = self.get_object()

        try:
            task.complete_task(actor=request.user)
        except Exception as error:
            return Response(
                {"detail": str(error)},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            HousekeepingTaskSerializer(task).data,
            status=status.HTTP_200_OK,
        )

    def perform_destroy(self, instance):
        if instance.status == HousekeepingTask.Status.COMPLETED:
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied(
                "Completed housekeeping tasks cannot be deleted."
            )

        instance.delete()