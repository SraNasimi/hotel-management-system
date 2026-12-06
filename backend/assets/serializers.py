
from rest_framework import serializers
from django.utils import timezone

from users.models import User
from .models import (
    Asset,
    AssetHistory,
    PreventiveMaintenancePlan,
    PreventiveMaintenanceRecord,
)


class AssetSerializer(serializers.ModelSerializer):
    can_delete = serializers.SerializerMethodField()
    room_number = serializers.SerializerMethodField()

    def get_can_delete(self, obj):
        if obj.status != Asset.Status.RETIRED:
            return False

        return not (
            obj.preventive_maintenance_plans.exists()
            or obj.preventive_maintenance_records.exists()
        )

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
            "is_room_critical",
            "can_delete",
            "purchase_date",
            "purchase_price",
            "description",
            "created_at",
            "updated_at",
        ]
        read_only_fields = ["created_at", "updated_at"]


class AssetHistorySerializer(serializers.ModelSerializer):
    asset_code = serializers.CharField(
        source="asset_code_snapshot",
        read_only=True,
    )

    asset_name = serializers.CharField(
        source="asset_name_snapshot",
        read_only=True,
    )

    class Meta:
        model = AssetHistory
        fields = [
            "id",
            "asset",
            "asset_code",
            "asset_name",
            "asset_code_snapshot",
            "asset_name_snapshot",
            "action",
            "from_room",
            "to_room",
            "description",
            "performed_by",
            "created_at",
        ]
        read_only_fields = [
            "asset",
            "asset_code",
            "asset_name",
            "asset_code_snapshot",
            "asset_name_snapshot",
            "performed_by",
            "created_at",
        ]


class PreventiveMaintenancePlanSerializer(serializers.ModelSerializer):
    asset_code = serializers.CharField(source="asset.code", read_only=True)
    asset_name = serializers.CharField(source="asset.name", read_only=True)
    assigned_to_name = serializers.SerializerMethodField()
    created_by_name = serializers.SerializerMethodField()
    is_overdue = serializers.SerializerMethodField()
    skill_warning = serializers.SerializerMethodField()

    def get_assigned_to_name(self, obj):
        if not obj.assigned_to:
            return None

        return (
            obj.assigned_to.get_full_name()
            or obj.assigned_to.username
        )

    def get_created_by_name(self, obj):
        if not obj.created_by:
            return None

        return (
            obj.created_by.get_full_name()
            or obj.created_by.username
        )

    def get_is_overdue(self, obj):
        return obj.is_active and obj.next_due_date < timezone.localdate()

    def get_skill_warning(self, obj):
        if not obj.assigned_to_id or not obj.asset.maintenance_skill_id:
            return None

        required_skill_id = obj.asset.maintenance_skill_id

        if any(
            skill.id == required_skill_id
            for skill in obj.assigned_to.maintenance_skills.all()
        ):
            return None

        return (
            "Assigned employee does not have the required skill: "
            f"{obj.asset.maintenance_skill.name}."
        )

    def validate_interval_days(self, value):
        if value < 1:
            raise serializers.ValidationError(
                "Service interval must be at least one day."
            )

        return value

    def validate_assigned_to(self, user):
        if user is not None:
            if user.role != User.Role.MAINTENANCE:
                raise serializers.ValidationError(
                    "Assigned user must be a maintenance employee."
                )

            if not user.is_active:
                raise serializers.ValidationError(
                    "Selected employee is inactive."
                )

        return user

    # بررسی اعتبار تاریخ‌ها و دارایی در ایجاد و ویرایش برنامه نگهداری
    def validate(self, attrs):
        instance = getattr(self, "instance", None)

        asset = attrs.get(
            "asset",
            instance.asset if instance else None,
        )

        next_due_date = attrs.get(
            "next_due_date",
            instance.next_due_date if instance else None,
        )

        last_service_date = attrs.get(
            "last_service_date",
            instance.last_service_date if instance else None,
        )

        if asset and asset.status == Asset.Status.RETIRED:
            raise serializers.ValidationError({
                "asset": (
                    "Preventive maintenance cannot be planned "
                    "for a retired asset."
                )
            })

        # جلوگیری از ایجاد برنامه نگهداری جدید برای دارایی اتاق غیرفعال
        if (
            instance is None
            and asset
            and asset.room_id
            and not asset.room.is_active
        ):
            raise serializers.ValidationError({
                "asset": (
                    "Preventive maintenance cannot be planned "
                    "for an asset in an inactive room."
                )
            })

        # تاریخ آخرین سرویس نباید در آینده باشد
        if (
            last_service_date is not None
            and last_service_date > timezone.localdate()
        ):
            raise serializers.ValidationError({
                "last_service_date": (
                    "Last service date cannot be in the future."
                )
            })

        if (
            last_service_date is not None
            and next_due_date is not None
            and next_due_date <= last_service_date
        ):
            raise serializers.ValidationError({
                "next_due_date": (
                    "Next due date must be after the last service date."
                )
            })

        return attrs

    class Meta:
        model = PreventiveMaintenancePlan
        fields = [
            "id",
            "asset",
            "asset_code",
            "asset_name",
            "title",
            "description",
            "interval_days",
            "last_service_date",
            "next_due_date",
            "assigned_to",
            "assigned_to_name",
            "skill_warning",
            "is_active",
            "is_overdue",
            "created_by",
            "created_by_name",
            "last_generated_due_date",
            "created_at",
            "updated_at",
        ]
        read_only_fields = [
            "skill_warning",
            "created_by",
            "last_generated_due_date",
            "created_at",
            "updated_at",
        ]


class PreventiveMaintenanceRecordSerializer(serializers.ModelSerializer):
    asset_code = serializers.CharField(source="asset.code", read_only=True)
    asset_name = serializers.CharField(source="asset.name", read_only=True)
    plan_title = serializers.CharField(
        source="plan.title",
        read_only=True,
        default=None,
    )
    performed_by_name = serializers.SerializerMethodField()

    def get_performed_by_name(self, obj):
        if not obj.performed_by:
            return None

        return (
            obj.performed_by.get_full_name()
            or obj.performed_by.username
        )

    def validate_cost(self, value):
        if value < 0:
            raise serializers.ValidationError(
                "Service cost cannot be negative."
            )
        return value

    # بررسی تاریخ سرویس و تطابق دارایی با برنامه نگهداری
    def validate(self, attrs):
        instance = getattr(self, "instance", None)

        plan = attrs.get(
            "plan",
            instance.plan if instance else None,
        )

        asset = attrs.get(
            "asset",
            instance.asset if instance else None,
        )

        serviced_on = attrs.get(
            "serviced_on",
            instance.serviced_on if instance else None,
        )

        # تاریخ انجام سرویس نباید در آینده باشد
        if (
            serviced_on is not None
            and serviced_on > timezone.localdate()
        ):
            raise serializers.ValidationError({
                "serviced_on": (
                    "Service date cannot be in the future."
                )
            })

        if plan is not None and asset is not None:
            if plan.asset_id != asset.id:
                raise serializers.ValidationError({
                    "asset": (
                        "The selected asset must match "
                        "the plan's asset."
                    )
                })

        return attrs

    class Meta:
        model = PreventiveMaintenanceRecord
        fields = [
            "id",
            "plan",
            "plan_title",
            "asset",
            "asset_code",
            "asset_name",
            "serviced_on",
            "performed_by",
            "performed_by_name",
            "description",
            "cost",
            "created_at",
        ]
        read_only_fields = [
            "performed_by",
            "created_at",
        ]
