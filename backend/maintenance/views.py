
from django.db import transaction
from django.shortcuts import get_object_or_404

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework.permissions import BasePermission

from .models import MaintenanceTicket
from .serializers import MaintenanceTicketSerializer

from notifications.services import notify_user
from notifications.models import Notification

from hotel_timeline.utils import create_timeline_event
from hotel_timeline.models import TimelineEvent
from rooms.services import refresh_room_status


class MaintenanceTicketPermission(BasePermission):
    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.role == "MANAGER":
            return True

        if user.role == "MAINTENANCE":
            allowed_actions = {
                "list",
                "retrieve",
                "start",
                "resolve",
            }

            return getattr(view, "action", None) in allowed_actions

        return False


class MaintenanceTicketViewSet(viewsets.ModelViewSet):
    queryset = MaintenanceTicket.objects.all().order_by(
        "-created_at",
        "-id"
    )
    serializer_class = MaintenanceTicketSerializer
    permission_classes = [MaintenanceTicketPermission]

    def get_queryset(self):
        queryset = MaintenanceTicket.objects.all().order_by(
            "-created_at",
            "-id"
        )

        if self.request.user.role == "MAINTENANCE":
            return queryset.filter(
                assigned_to=self.request.user
            )

        return queryset

    # دریافت تیکت با قفل برای جلوگیری از تغییرات هم‌زمان
    def get_locked_ticket(self):
        queryset = self.filter_queryset(
            self.get_queryset().select_for_update()
        )

        lookup_url_kwarg = self.lookup_url_kwarg or "pk"

        filter_kwargs = {
            self.lookup_field: self.kwargs[lookup_url_kwarg]
        }

        ticket = get_object_or_404(
            queryset,
            **filter_kwargs
        )

        self.check_object_permissions(self.request, ticket)

        return ticket

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        with transaction.atomic():
            ticket = self.get_locked_ticket()

            if ticket.status != MaintenanceTicket.Status.OPEN:
                return Response(
                    {"detail": "Only open tickets can be started."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            ticket.status = MaintenanceTicket.Status.IN_PROGRESS
            ticket.save(actor=request.user)

            response_data = MaintenanceTicketSerializer(
                ticket,
                context={"request": request}
            ).data

        return Response(
            response_data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="resolve")
    def resolve(self, request, pk=None):
        with transaction.atomic():
            ticket = self.get_locked_ticket()

            if ticket.status != MaintenanceTicket.Status.IN_PROGRESS:
                return Response(
                    {"detail": "Only in-progress tickets can be resolved."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            ticket.status = MaintenanceTicket.Status.RESOLVED
            ticket.save(actor=request.user)

            response_data = MaintenanceTicketSerializer(
                ticket,
                context={"request": request}
            ).data

        return Response(
            response_data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="close")
    def close(self, request, pk=None):
        with transaction.atomic():
            ticket = self.get_locked_ticket()

            if ticket.status != MaintenanceTicket.Status.RESOLVED:
                return Response(
                    {"detail": "Only resolved tickets can be closed."},
                    status=status.HTTP_400_BAD_REQUEST,
                )

            ticket.status = MaintenanceTicket.Status.CLOSED
            ticket.save(actor=request.user)

            response_data = MaintenanceTicketSerializer(
                ticket,
                context={"request": request}
            ).data

        return Response(
            response_data,
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    def create(self, request, *args, **kwargs):
        serializer = self.get_serializer(data=request.data)

        asset_id = request.data.get("asset")

        if asset_id not in (None, ""):
            # اعتبارسنجی شناسه دارایی با فیلد خود Serializer
            asset_reference = serializer.fields["asset"].to_internal_value(
                asset_id
            )

            from assets.models import Asset

            # قفل‌کردن دارایی پیش از اعتبارسنجی نهایی و ایجاد تیکت
            get_object_or_404(
                Asset.objects.select_for_update(),
                pk=asset_reference.pk,
            )

        serializer.is_valid(raise_exception=True)
        self.perform_create(serializer)

        headers = self.get_success_headers(serializer.data)

        return Response(
            serializer.data,
            status=status.HTTP_201_CREATED,
            headers=headers,
        )

    def perform_create(self, serializer):
        ticket = serializer.save(
            reported_by=self.request.user,
            actor=self.request.user,
        )

        if ticket.assigned_to:
            create_timeline_event(
                title="Maintenance Assigned",
                description=(
                    f"Maintenance ticket '{ticket.title}' "
                    f"was assigned to "
                    f"{ticket.assigned_to.get_full_name() or ticket.assigned_to.username}."
                ),
                event_type=TimelineEvent.EventType.MAINTENANCE,
                room_number=ticket.room.number,
                actor=self.request.user,
            )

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

        with transaction.atomic():
            room = instance.room
            instance.delete()
            refresh_room_status(room)