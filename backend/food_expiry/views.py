from rest_framework import viewsets

from .models import (
    Food,
    FoodItem,
    FoodStock,
    FoodStockMovement,
)

from .serializers import (
    FoodSerializer,
    FoodItemSerializer,
    FoodStockSerializer,
    FoodStockMovementSerializer,
)

from users.permissions import IsManagerOrInventory


class FoodViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Food.objects.all().order_by("name")
    serializer_class = FoodSerializer
    permission_classes = [IsManagerOrInventory]


class FoodItemViewSet(viewsets.ModelViewSet):
    queryset = FoodItem.objects.select_related("food").all()
    serializer_class = FoodItemSerializer
    permission_classes = [IsManagerOrInventory]


class FoodStockViewSet(viewsets.ModelViewSet):
    queryset = FoodStock.objects.select_related(
        "item",
        "item__food",
    ).all().order_by("-created_at")

    serializer_class = FoodStockSerializer
    permission_classes = [IsManagerOrInventory]

class FoodStockMovementViewSet(viewsets.ModelViewSet):
    queryset = FoodStockMovement.objects.select_related(
        "stock",
        "stock__item",
        "stock__item__food",
    ).all()
    serializer_class = FoodStockMovementSerializer
    permission_classes = [IsManagerOrInventory]

    def perform_create(self, serializer):
        movement = serializer.save()
        movement.apply_movement(actor=self.request.user)