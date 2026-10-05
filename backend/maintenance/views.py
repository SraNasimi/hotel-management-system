from django.shortcuts import render

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import MaintenanceTicket
from .serializers import MaintenanceTicketSerializer
from users.permissions import IsManagerOrMaintenance
from notifications.services import notify_user
from notifications.models import Notification


class MaintenanceTicketViewSet(viewsets.ModelViewSet):
    queryset = MaintenanceTicket.objects.all().order_by("-created_at", "-id")
    serializer_class = MaintenanceTicketSerializer
    permission_classes = [IsManagerOrMaintenance]

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        ticket = self.get_object()

        if ticket.status != MaintenanceTicket.Status.OPEN:
            return Response(
                {"detail": "Only open tickets can be started."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ticket.status = MaintenanceTicket.Status.IN_PROGRESS
        ticket.save(actor=request.user)

        return Response(
            MaintenanceTicketSerializer(ticket).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="resolve")
    def resolve(self, request, pk=None):
        ticket = self.get_object()

        if ticket.status != MaintenanceTicket.Status.IN_PROGRESS:
            return Response(
                {"detail": "Only in-progress tickets can be resolved."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ticket.status = MaintenanceTicket.Status.RESOLVED
        ticket.save(actor=request.user)

        return Response(
            MaintenanceTicketSerializer(ticket).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="close")
    def close(self, request, pk=None):
        ticket = self.get_object()

        if ticket.status != MaintenanceTicket.Status.RESOLVED:
            return Response(
                {"detail": "Only resolved tickets can be closed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        ticket.status = MaintenanceTicket.Status.CLOSED
        ticket.save(actor=request.user)

        return Response(
            MaintenanceTicketSerializer(ticket).data,
            status=status.HTTP_200_OK,
        )

    def perform_create(self, serializer):
        ticket = serializer.save(reported_by=self.request.user)

        if ticket.assigned_to:
            notify_user(
                title="Maintenance Assignment",
                message=(
                    f"Maintenance ticket assigned to you: "
                    f"{ticket.title} — Room {ticket.room.number}"
                ),
                notification_type=Notification.NotificationType.MAINTENANCE,
                user=ticket.assigned_to,
            )

    def perform_destroy(self, instance):
        if instance.status == MaintenanceTicket.Status.CLOSED:
            from rest_framework.exceptions import PermissionDenied

            raise PermissionDenied(
                "Closed maintenance tickets cannot be deleted."
            )

        instance.delete()