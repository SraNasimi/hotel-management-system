from rest_framework import serializers

from .models import MaintenanceTicket
from users.models import User


class MaintenanceTicketSerializer(serializers.ModelSerializer):
    room_number = serializers.SerializerMethodField()
    asset_name = serializers.SerializerMethodField()
    skill_name = serializers.SerializerMethodField()
    assigned_to_name = serializers.SerializerMethodField()

    def get_room_number(self, obj):
        if not obj.room:
            return "-"
        return obj.room.number

    def get_asset_name(self, obj):
        if not obj.asset:
            return "-"
        return obj.asset.name

    def get_skill_name(self, obj):
        if not obj.skill:
            return "-"
        return obj.skill.name

    def get_assigned_to_name(self, obj):
        if not obj.assigned_to:
            return "-"

        full_name = (
            f"{obj.assigned_to.first_name} "
            f"{obj.assigned_to.last_name}"
        ).strip()

        return full_name or obj.assigned_to.username

    def validate_assigned_to(self, user):
        if user is None:
            return user

        if user.role != User.Role.MAINTENANCE:
            raise serializers.ValidationError(
                "Assigned user must be a maintenance employee."
            )

        if not user.is_active:
            raise serializers.ValidationError(
                "Selected employee is inactive."
            )

        skill = self.initial_data.get("skill")

        if skill:
            try:
                skill_id = int(skill)
            except (TypeError, ValueError):
                raise serializers.ValidationError(
                    "Invalid maintenance skill."
                )

            if not user.maintenance_skills.filter(
                id=skill_id
            ).exists():
                raise serializers.ValidationError(
                    "Selected employee does not have this maintenance skill."
                )

        return user

    def create(self, validated_data):
        actor = validated_data.pop("actor", None)

        ticket = MaintenanceTicket(**validated_data)
        ticket.save(actor=actor)

        return ticket

    class Meta:
        model = MaintenanceTicket
        fields = [
            "id",
            "room",
            "room_number",
            "asset",
            "asset_name",
            "skill",
            "skill_name",
            "title",
            "description",
            "status",
            "priority",
            "assigned_to",
            "assigned_to_name",
            "created_at",
            "resolved_at",
        ]
        read_only_fields = [
            "status",
            "created_at",
            "resolved_at",
        ]