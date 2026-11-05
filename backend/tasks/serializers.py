from rest_framework import serializers
from .models import Task

class TaskSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.SerializerMethodField()
    room_number = serializers.SerializerMethodField()
    asset_name = serializers.SerializerMethodField()
    skill_name = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = "__all__"
        read_only_fields = [
            "created_by",
            "completed_at",
            "room_number",
            "asset_name",
            "skill_name",
            "assigned_to_name",
        ]

    def get_assigned_to_name(self, obj):
        if not obj.assigned_to:
            return None

        full_name = (
            f"{obj.assigned_to.first_name} "
            f"{obj.assigned_to.last_name}"
        ).strip()

        return full_name or obj.assigned_to.username

    def get_room_number(self, obj):
        if not obj.review or not obj.review.room:
            return None

        return obj.review.room.number

    def get_asset_name(self, obj):
        if not obj.asset:
            return None

        return obj.asset.name

    def get_skill_name(self, obj):
        if not obj.skill:
            return None

        return obj.skill.name