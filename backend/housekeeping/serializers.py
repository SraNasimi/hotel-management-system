from rest_framework import serializers
from .models import HousekeepingTask
from users.models import User


class HousekeepingTaskSerializer(serializers.ModelSerializer):
    room_number = serializers.SerializerMethodField()

    def get_room_number(self, obj):
        if not obj.room:
            return "-"

        return obj.room.number

    def validate_assigned_to(self, user):
        if user is None:
            return user

        if user.role != User.Role.HOUSEKEEPING:
            raise serializers.ValidationError(
                "Assigned user must be a housekeeping employee."
            )

        return user

    class Meta:
        model = HousekeepingTask
        fields = [
            "id",
            "room",
            "room_number",
            "assigned_to",
            "status",
            "notes",
            "created_at",
            "completed_at",
        ]
        read_only_fields = [
            "status",
            "created_at",
            "completed_at",
        ]