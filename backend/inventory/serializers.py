
from decimal import Decimal

from django.db import transaction
from rest_framework import serializers

from .models import InventoryItem, StockMovement


class InventoryItemSerializer(serializers.ModelSerializer):
    quantity = serializers.DecimalField(
        max_digits=10,
        decimal_places=2,
        min_value=Decimal("0.00"),
        required=False,
    )

    class Meta:
        model = InventoryItem
        fields = "__all__"

    @transaction.atomic
    def create(self, validated_data):
        initial_quantity = validated_data.pop(
            "quantity",
            Decimal("0.00"),
        )

        # کالا ابتدا با موجودی صفر ایجاد می‌شود.
        item = InventoryItem.objects.create(
            quantity=Decimal("0.00"),
            **validated_data,
        )

        # موجودی اولیه از طریق گردش ورود ثبت می‌شود.
        if initial_quantity > 0:
            movement = StockMovement.objects.create(
                item=item,
                movement_type=StockMovement.MovementType.IN,
                quantity=initial_quantity,
                description="Initial stock",
            )

            movement.apply_movement(
                actor=self.context["request"].user,
            )

        return item

    def update(self, instance, validated_data):
        # تغییر مستقیم موجودی از طریق ویرایش کالا مجاز نیست.
        validated_data.pop("quantity", None)

        return super().update(instance, validated_data)


class StockMovementSerializer(serializers.ModelSerializer):
    def validate(self, attrs):
        movement = StockMovement(**attrs)
        movement.clean()
        return attrs

    class Meta:
        model = StockMovement
        fields = "__all__"