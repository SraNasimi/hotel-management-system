from rest_framework import viewsets
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import BasePermission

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
    queryset = Asset.objects.all().select_related(
    "room"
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

    def perform_update(self, serializer):
        old_asset = self.get_object()
        old_room = old_asset.room
        old_status = old_asset.status

        asset = serializer.save()

        if old_room != asset.room:
            AssetHistory.objects.create(
                asset=asset,
                action="MOVED",
                from_room=old_room,
                to_room=asset.room,
                description="Asset location was changed.",
                performed_by=self.request.user,
            )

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

    def perform_destroy(self, instance):
        if instance.status != Asset.Status.RETIRED:
            raise PermissionDenied(
                "Only retired assets can be deleted."
            )

        instance.delete()

class AssetHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AssetHistory.objects.all().select_related(
    "asset",
    "from_room",
    "to_room",
    "performed_by",
    ).order_by("-created_at", "-id")

    serializer_class = AssetHistorySerializer
    permission_classes = [IsManagerOrMaintenanceReadOnly]