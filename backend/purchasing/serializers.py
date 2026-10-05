from rest_framework import serializers
from .models import PurchaseRequest


class PurchaseRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = PurchaseRequest
        fields = "__all__"
        read_only_fields = [
            "status",
            "created_at",
            "approved_at",
            "completed_at",
        ]