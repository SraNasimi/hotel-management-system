from django.db import transaction

from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import BasePermission

from rooms.services import refresh_room_status
from maintenance.models import MaintenanceTicket

from .models import Asset, AssetHistory
from .serializers import AssetSerializer, AssetHistorySerializer


class IsManagerOrMaintenanceReadOnly(BasePermission):
    """
    Managers can perform all asset operations.
    Reception and maintenance employees can only read assets
    and asset history.
    """

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.role == "MANAGER":
            return True

        if user.role in ["RECEPTION", "MAINTENANCE"]:
            return request.method in ("GET", "HEAD", "OPTIONS")

        return False


class AssetViewSet(viewsets.ModelViewSet):
    queryset = Asset.objects.select_related(
        "room",
        "maintenance_skill",
    ).order_by("-created_at", "-id")

    serializer_class = AssetSerializer
    permission_classes = [IsManagerOrMaintenanceReadOnly]

    def perform_create(self, serializer):
        asset = serializer.save()

        AssetHistory.objects.create(
            asset=asset,
            action="CREATED",
            to_room=asset.room,
            description="Asset was created.",
            performed_by=self.request.user,
        )

    @transaction.atomic
    def perform_update(self, serializer):
        old_asset = self.get_object()
        old_room = old_asset.room
        old_status = old_asset.status

        asset = serializer.save()

        # Record asset movement.
        if old_room != asset.room:
            AssetHistory.objects.create(
                asset=asset,
                action="MOVED",
                from_room=old_room,
                to_room=asset.room,
                description="Asset location was changed.",
                performed_by=self.request.user,
            )

        # Record status changes.
        if old_status != asset.status:
            AssetHistory.objects.create(
                asset=asset,
                action="STATUS_CHANGED",
                description=(
                    f"Asset status changed from "
                    f"{old_status} to {asset.status}."
                ),
                performed_by=self.request.user,
            )

        # Automatically create a maintenance ticket when the asset
        # transitions into UNDER_MAINTENANCE.
        if (
            old_status != Asset.Status.UNDER_MAINTENANCE
            and asset.status == Asset.Status.UNDER_MAINTENANCE
        ):
            if not asset.room:
                raise ValidationError({
                    "room": (
                        "The asset must be assigned to a room "
                        "before maintenance can be requested."
                    )
                })

            active_ticket_exists = MaintenanceTicket.objects.filter(
                asset=asset,
                status__in=[
                    MaintenanceTicket.Status.OPEN,
                    MaintenanceTicket.Status.IN_PROGRESS,
                ],
            ).exists()

            if not active_ticket_exists:
                skill = asset.maintenance_skill
                assigned_employee = None

                if skill:
                    assigned_employee = (
                        skill.employees.filter(
                            role="MAINTENANCE",
                            is_active=True,
                        )
                        .order_by("id")
                        .first()
                    )

                ticket = MaintenanceTicket(room=asset.room,
                    asset=asset,
                    skill=skill,
                    reported_by=self.request.user,
                    assigned_to=assigned_employee,
                    title=f"Repair: {asset.name}",
                    description=(
                        f"Maintenance is required for asset "
                        f"{asset.code} - {asset.name}."
                    ),
                    priority=MaintenanceTicket.Priority.HIGH,
                    status=MaintenanceTicket.Status.OPEN,
                )

                ticket.save(actor=self.request.user)

                # Notify the assigned maintenance employee.
                if assigned_employee:
                    from notifications.models import Notification
                    from notifications.services import notify_user

                    notify_user(
                        title="Maintenance Assignment",
                        message=(
                            f"Maintenance ticket assigned to you: "
                            f"{ticket.title} — "
                            f"Room {asset.room.number}"
                        ),
                        notification_type=(
                            Notification.NotificationType.MAINTENANCE
                        ),
                        user=assigned_employee,
                    )

        # Keep room status synchronized.
        if old_room:
            refresh_room_status(old_room)

        if (
            asset.room
            and (
                old_room is None
                or asset.room.pk != old_room.pk
            )
        ):
            refresh_room_status(asset.room)

    def perform_destroy(self, instance):
        if instance.status != Asset.Status.RETIRED:
            raise PermissionDenied(
                "Only retired assets can be deleted."
            )

        old_room = instance.room
        instance.delete()

        if old_room:
            refresh_room_status(old_room)


class AssetHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AssetHistory.objects.select_related(
        "asset",
        "from_room",
        "to_room",
        "performed_by",
    ).order_by("-created_at", "-id")

    serializer_class = AssetHistorySerializer
    permission_classes = [IsManagerOrMaintenanceReadOnly]