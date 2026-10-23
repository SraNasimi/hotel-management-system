from rest_framework import serializers

from .models import Asset, AssetHistory

class AssetSerializer(serializers.ModelSerializer):
    room_number = serializers.SerializerMethodField()

    def get_room_number(self, obj):
        if not obj.room:
            return None
        return obj.room.number

    class Meta:
        model = Asset
        fields = [
            "id",
            "code",
            "name",
            "asset_type",
            "room",
            "room_number",
            "maintenance_skill",
            "location",
            "status",
            "purchase_date",
            "purchase_price",
            "description",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]

class AssetHistorySerializer(serializers.ModelSerializer):
    asset_code = serializers.CharField(
    source="asset.code",
    read_only=True,
    )

    class Meta:
        model = AssetHistory
        fields = [
            "id",
            "asset",
            "asset_code",
            "action",
            "from_room",
            "to_room",
            "description",
            "performed_by",
            "created_at",
        ]
        read_only_fields = ["performed_by", "created_at"]