
from django.db import transaction
from django.db.models import Exists, OuterRef
from django.core.exceptions import ValidationError as DjangoValidationError

from rest_framework import viewsets
from rest_framework.permissions import BasePermission, SAFE_METHODS
from rest_framework.exceptions import ValidationError as DRFValidationError

from notifications.models import Notification
from notifications.services import notify_managers_and_inventory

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


class ManagerOrInventoryStockPermission(BasePermission):
    """
    Managers can perform all operations.
    Inventory staff can view records and create new records only.
    """

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.role == "MANAGER":
            return True

        if user.role == "INVENTORY":
            return (
                request.method in SAFE_METHODS
                or request.method == "POST"
            )

        return False


class FoodViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = Food.objects.all().order_by("name")
    serializer_class = FoodSerializer
    permission_classes = [IsManagerOrInventory]


class FoodItemViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = FoodItem.objects.select_related("food").all()
    serializer_class = FoodItemSerializer
    permission_classes = [IsManagerOrInventory]


class FoodStockViewSet(viewsets.ModelViewSet):
    queryset = (
        FoodStock.objects
        .select_related("item", "item__food")
        .annotate(
            has_movements=Exists(
                FoodStockMovement.objects.filter(
                    stock_id=OuterRef("pk")
                )
            )
        )
        .order_by("expiration_date", "id")
    )

    serializer_class = FoodStockSerializer
    permission_classes = [ManagerOrInventoryStockPermission]

    @transaction.atomic
    def perform_create(self, serializer):
        stock = serializer.save()

        item = stock.item

        if item.is_low_stock():
            notify_managers_and_inventory(
                title="Low Food Stock Alert",
                message=(
                    f"{item.food.name} food stock is low. "
                    f"Current quantity: {item.total_quantity()}, "
                    f"minimum required: {item.minimum_quantity}."
                ),
                notification_type=Notification.NotificationType.LOW_STOCK,
            )

    def perform_destroy(self, instance):
        if instance.movements.exists():
            raise DRFValidationError(
                "Food stock with movement history cannot be deleted."
            )

        instance.delete()


class FoodStockMovementViewSet(viewsets.ModelViewSet):
    queryset = FoodStockMovement.objects.select_related(
        "stock",
        "stock__item",
        "stock__item__food",
    ).all()

    serializer_class = FoodStockMovementSerializer
    permission_classes = [ManagerOrInventoryStockPermission]

    @transaction.atomic
    def perform_create(self, serializer):
        movement = serializer.save()
        try:
            movement.apply_movement(actor=self.request.user)
        except DjangoValidationError as exc:
            raise DRFValidationError({"quantity": exc.messages})

    def update(self, request, *args, **kwargs):
        from rest_framework.exceptions import MethodNotAllowed
        raise MethodNotAllowed("PUT")

    def destroy(self, request, *args, **kwargs):
        from rest_framework.exceptions import MethodNotAllowed
        raise MethodNotAllowed("DELETE")