
from rest_framework import serializers

from .models import (
    Food,
    FoodItem,
    FoodStock,
    FoodStockMovement,
)


class FoodSerializer(serializers.ModelSerializer):
    class Meta:
        model = Food
        fields = "__all__"


class FoodItemSerializer(serializers.ModelSerializer):
    food_name = serializers.CharField(
        source="food.name",
        read_only=True
    )

    food_category = serializers.CharField(
        source="food.category",
        read_only=True
    )

    food_unit = serializers.CharField(
        source="food.unit",
        read_only=True
    )

    total_quantity = serializers.SerializerMethodField()

    class Meta:
        model = FoodItem
        fields = (
            "id",
            "food",
            "food_name",
            "food_category",
            "food_unit",
            "minimum_quantity",
            "total_quantity",
            "created_at",
            "updated_at",
        )

    def get_total_quantity(self, obj):
        return obj.total_quantity()


class FoodStockSerializer(serializers.ModelSerializer):
    food_name = serializers.CharField(
        source="item.food.name",
        read_only=True
    )

    food_category = serializers.CharField(
        source="item.food.category",
        read_only=True
    )

    food_unit = serializers.CharField(
        source="item.food.unit",
        read_only=True
    )

    minimum_quantity = serializers.DecimalField(
        source="item.minimum_quantity",
        max_digits=10,
        decimal_places=2,
        read_only=True
    )

    has_movements = serializers.BooleanField(read_only=True)

    def to_internal_value(self, data):
        if self.instance is not None and "quantity" in data:
            raise serializers.ValidationError({
                "quantity": "Stock quantity can only be changed through stock movements."
            })

        return super().to_internal_value(data)

    class Meta:
        model = FoodStock
        fields = (
            "id",
            "item",
            "food_name",
            "food_category",
            "food_unit",
            "quantity",
            "minimum_quantity",
            "expiration_date",
            "description",
            "has_movements",
            "created_at",
            "updated_at",
        )


class FoodStockMovementSerializer(serializers.ModelSerializer):
    class Meta:
        model = FoodStockMovement
        fields = "__all__"

    def validate(self, attrs):
        stock = attrs.get("stock")
        movement_type = attrs.get("movement_type")
        quantity = attrs.get("quantity")

        if (
            movement_type == FoodStockMovement.MovementType.OUT
            and quantity > stock.quantity
        ):
            raise serializers.ValidationError(
                "Stock Out quantity cannot be greater than available stock."
            )

        return attrs