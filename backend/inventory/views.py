from rest_framework import serializers, viewsets
from rest_framework.permissions import SAFE_METHODS
from django.db import transaction

from .models import InventoryItem, StockMovement
from .serializers import (
    InventoryItemSerializer,
    StockMovementSerializer,
)
from users.permissions import IsManager, IsManagerOrInventory
from django.db.models.deletion import ProtectedError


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

    # جلوگیری از حذف کالاهایی که سابقه گردش موجودی دارند
    def perform_destroy(self, instance):
        try:
            instance.delete()
        except ProtectedError:
            raise serializers.ValidationError({
                "detail": (
                    "This inventory item cannot be deleted "
                    "because it has stock movement history."
                )
            })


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

    # بررسی مجدد موجودی و جلوگیری از خروج هم‌زمان بیش از موجودی کالا
    @transaction.atomic
    def perform_create(self, serializer):
        item_id = serializer.validated_data["item"].pk

        item = InventoryItem.objects.select_for_update().get(
            pk=item_id
        )

        movement_type = serializer.validated_data["movement_type"]
        quantity = serializer.validated_data["quantity"]

        if (
            movement_type == StockMovement.MovementType.OUT
            and quantity > item.quantity
        ):
            raise serializers.ValidationError({
                "quantity": (
                    "Stock Out quantity cannot be greater "
                    "than available stock."
                )
            })

        movement = serializer.save(item=item)
        movement.apply_movement(actor=self.request.user)