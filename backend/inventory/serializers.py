from rest_framework import serializers

from .models import InventoryItem, StockMovement


class InventoryItemSerializer(serializers.ModelSerializer):
    class Meta:
        model = InventoryItem
        fields = "__all__"
        read_only_fields = ("quantity",)


class StockMovementSerializer(serializers.ModelSerializer):
    def validate(self, attrs):
        movement = StockMovement(**attrs)
        movement.clean()
        return attrs

    class Meta:
        model = StockMovement
        fields = "__all__"