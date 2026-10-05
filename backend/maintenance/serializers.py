from rest_framework import serializers
from .models import MaintenanceTicket


class MaintenanceTicketSerializer(serializers.ModelSerializer):
    room_number = serializers.SerializerMethodField()

    def get_room_number(self, obj):
        if not obj.room:
            return "-"

        return obj.room.number

    class Meta:
        model = MaintenanceTicket
        fields = [
            "id",
            "room",
            "room_number",
            "title",
            "description",
            "status",
            "priority",
            "assigned_to",
            "created_at",
            "resolved_at",
        ]
        read_only_fields = [
            "status",
            "created_at",
            "resolved_at",
        ]