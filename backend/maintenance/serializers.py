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

    # بررسی معتبر بودن مسئول انتخاب‌شده برای تیکت تعمیرات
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

        return user

    # بررسی تطابق مهارت مسئول و اتاق دارایی با اتاق تیکت
    def validate(self, attrs):
        assigned_to = attrs.get(
            "assigned_to",
            self.instance.assigned_to if self.instance else None,
        )

        skill = attrs.get(
            "skill",
            self.instance.skill if self.instance else None,
        )

        room = attrs.get(
            "room",
            self.instance.room if self.instance else None,
        )

        asset = attrs.get(
            "asset",
            self.instance.asset if self.instance else None,
        )

        if (
            assigned_to
            and skill
            and not assigned_to.maintenance_skills.filter(
                pk=skill.pk
            ).exists()
        ):
            raise serializers.ValidationError({
                "assigned_to": (
                    "Selected employee does not have this maintenance skill."
                )
            })

        if asset and room and asset.room_id != room.id:
            raise serializers.ValidationError({
                "asset": (
                    "Selected asset does not belong to this room."
                )
            })

        return attrs
    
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