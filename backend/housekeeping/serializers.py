
from rest_framework import serializers

from .models import HousekeepingTask, HousekeepingChecklistItem
from users.models import User


class HousekeepingChecklistItemSerializer(serializers.ModelSerializer):

    class Meta:
        model = HousekeepingChecklistItem
        fields = [
            "id",
            "task",
            "title",
            "is_completed",
            "completed_at",
            "completed_by",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "task",
            "is_completed",
            "completed_at",
            "completed_by",
            "created_at",
        ]


class HousekeepingTaskSerializer(serializers.ModelSerializer):
    room_number = serializers.SerializerMethodField()
    assigned_to_name = serializers.SerializerMethodField()
    checklist_items = HousekeepingChecklistItemSerializer(
        many=True,
        read_only=True
    )

    def get_room_number(self, obj):
        if not obj.room:
            return "-"

        return obj.room.number

    def get_assigned_to_name(self, obj):
        if not obj.assigned_to:
            return "-"

        full_name = (
            f"{obj.assigned_to.first_name} "
            f"{obj.assigned_to.last_name}"
        ).strip()

        return full_name or obj.assigned_to.username

    def validate_room(self, room):
        # برای اتاق غیرفعال، وظیفه خانه‌داری جدید ایجاد نمی‌شود.
        if not room.is_active:
            raise serializers.ValidationError(
                "Inactive rooms cannot receive new housekeeping tasks."
            )

        return room

    def validate_assigned_to(self, user):
        if user is None:
            return user

        if user.role != User.Role.HOUSEKEEPING:
            raise serializers.ValidationError(
                "Assigned user must be a housekeeping employee."
            )

        if not user.is_active:
            raise serializers.ValidationError(
                "Selected employee is inactive."
            )

        return user

    class Meta:
        model = HousekeepingTask
        fields = [
            "id",
            "room",
            "room_number",
            "assigned_to",
            "assigned_to_name",
            "status",
            "notes",
            "created_at",
            "completed_at",
            "checklist_items",
        ]
        read_only_fields = [
            "status",
            "created_at",
            "completed_at",
            "checklist_items",
        ]