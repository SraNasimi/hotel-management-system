from rest_framework import viewsets
from .models import InventoryItem, StockMovement
from .serializers import InventoryItemSerializer, StockMovementSerializer
from users.permissions import IsManagerOrInventory


class InventoryItemViewSet(viewsets.ModelViewSet):
    queryset = InventoryItem.objects.all().order_by("-created_at", "-id")
    serializer_class = InventoryItemSerializer
    permission_classes = [IsManagerOrInventory]


class StockMovementViewSet(
    viewsets.GenericViewSet,
    viewsets.mixins.CreateModelMixin,
    viewsets.mixins.ListModelMixin,
    viewsets.mixins.RetrieveModelMixin,
):
    queryset = StockMovement.objects.all().order_by("-created_at", "-id")
    serializer_class = StockMovementSerializer
    permission_classes = [IsManagerOrInventory]

    def perform_create(self, serializer):
        movement = serializer.save()
        movement.apply_movement(actor=self.request.user)