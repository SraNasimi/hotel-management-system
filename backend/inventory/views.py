from rest_framework import viewsets
from rest_framework.permissions import SAFE_METHODS

from .models import InventoryItem, StockMovement
from .serializers import (
    InventoryItemSerializer,
    StockMovementSerializer,
)
from users.permissions import IsManager, IsManagerOrInventory


class InventoryItemViewSet(viewsets.ModelViewSet):
    queryset = InventoryItem.objects.all().order_by(
        "-created_at",
        "-id",
    )
    serializer_class = InventoryItemSerializer

    def get_permissions(self):
        if self.request.method in SAFE_METHODS:
            permission_classes = [IsManagerOrInventory]
        else:
            permission_classes = [IsManager]

        return [permission() for permission in permission_classes]


class StockMovementViewSet(
    viewsets.GenericViewSet,
    viewsets.mixins.CreateModelMixin,
    viewsets.mixins.ListModelMixin,
    viewsets.mixins.RetrieveModelMixin,
):
    queryset = StockMovement.objects.all().order_by(
        "-created_at",
        "-id",
    )
    serializer_class = StockMovementSerializer
    permission_classes = [IsManagerOrInventory]

    def perform_create(self, serializer):
        movement = serializer.save()
        movement.apply_movement(actor=self.request.user)