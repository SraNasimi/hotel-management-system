
from django.utils import timezone
from rest_framework import serializers

from .models import Room, RoomMaintenancePeriod
from maintenance.models import MaintenanceTicket
from users.models import User, MaintenanceSkill


class RoomSerializer(serializers.ModelSerializer):

    class Meta:
        model = Room
        fields = [
            "id",
            "number",
            "floor",
            "room_type",
            "capacity",
            "price_per_night",
            "status",
            "description",
            "is_active",
        ]
        read_only_fields = ["status", "is_active"]


class PublicRoomSerializer(serializers.ModelSerializer):
    reviews = serializers.SerializerMethodField()

    class Meta:
        model = Room
        fields = [
            "id",
            "number",
            "floor",
            "room_type",
            "capacity",
            "price_per_night",
            "description",
            "reviews",
        ]

    def get_reviews(self, obj):
        from reviews.serializers import PublicReviewSerializer

        reviews = obj.reviews.filter(
            is_published=True
        ).order_by(
            "-created_at",
            "-id"
        )

        return PublicReviewSerializer(
            reviews,
            many=True
        ).data


class RoomMaintenancePeriodSerializer(serializers.ModelSerializer):
    maintenance_type_display = serializers.CharField(
        source="get_maintenance_type_display",
        read_only=True,
    )
    status_display = serializers.CharField(
        source="get_status_display",
        read_only=True,
    )
    room_number = serializers.CharField(
        source="room.number",
        read_only=True,
    )
    created_by_name = serializers.SerializerMethodField()

    def get_created_by_name(self, obj):
        full_name = obj.created_by.get_full_name().strip()

        return full_name or obj.created_by.username

    class Meta:
        model = RoomMaintenancePeriod
        fields = [
            "id",
            "room",
            "room_number",
            "maintenance_type",
            "maintenance_type_display",
            "status",
            "status_display",
            "start_date",
            "expected_end_date",
            "actual_start_date",
            "actual_end_date",
            "reason",
            "created_by",
            "created_by_name",
            "created_at",
            "cancelled_at",
        ]
        read_only_fields = fields



class StartRoomMaintenanceSerializer(serializers.Serializer):
    maintenance_type = serializers.ChoiceField(
        choices=RoomMaintenancePeriod.MaintenanceType.choices,
    )

    start_date = serializers.DateField(
        default=timezone.localdate,
    )

    expected_end_date = serializers.DateField()

    # اطلاعات تیکت تعمیرات
    title = serializers.CharField(
        max_length=200,
        required=False,
        allow_blank=False,
        trim_whitespace=True,
    )

    description = serializers.CharField(
        required=False,
        allow_blank=False,
        trim_whitespace=True,
    )

    # برای سازگاری با درخواست‌های قدیمی
    reason = serializers.CharField(
        required=False,
        allow_blank=False,
        trim_whitespace=True,
    )

    priority = serializers.ChoiceField(
        choices=[
            ("LOW", "Low"),
            ("MEDIUM", "Medium"),
            ("HIGH", "High"),
            ("URGENT", "Urgent"),
        ],
        default="MEDIUM",
    )

    skill = serializers.PrimaryKeyRelatedField(
        queryset=MaintenanceSkill.objects.all(),
        required=False,
        allow_null=True,
    )

    assigned_to = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(
            role=User.Role.MAINTENANCE,
            is_active=True,
        ),
        required=False,
        allow_null=True,
    )

    def validate(self, attrs):
        today = timezone.localdate()

        start_date = attrs["start_date"]
        expected_end_date = attrs["expected_end_date"]
        maintenance_type = attrs["maintenance_type"]

        # توضیحات فرم، هم برای تیکت و هم برای دلیل دوره تعمیرات استفاده می‌شود.
        description = attrs.get("description") or attrs.get("reason")

        if not description:
            raise serializers.ValidationError({
                "description": "Description is required."
            })

        attrs["description"] = description
        attrs["reason"] = description

        if expected_end_date < start_date:
            raise serializers.ValidationError({
                "expected_end_date": (
                    "Expected end date cannot be before start date."
                )
            })

        if maintenance_type == "UNPLANNED":
            if start_date != today:
                raise serializers.ValidationError({
                    "start_date": (
                        "Unplanned maintenance must start today."
                    )
                })

        elif maintenance_type == "PLANNED":
            if start_date < today:
                raise serializers.ValidationError({
                    "start_date": (
                        "Planned maintenance cannot start in the past."
                    )
                })

        assigned_to = attrs.get("assigned_to")
        skill = attrs.get("skill")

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

        return attrs
