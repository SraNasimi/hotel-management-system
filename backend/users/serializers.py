from django.contrib.auth.password_validation import validate_password

from rest_framework import serializers
from rest_framework_simplejwt.serializers import TokenObtainPairSerializer

from .models import User, MaintenanceSkill
from rest_framework_simplejwt.token_blacklist.models import (
    OutstandingToken,
    BlacklistedToken,
)
from django.db import transaction


class UserSerializer(serializers.ModelSerializer):
    maintenance_skill_ids = serializers.SerializerMethodField()

    def get_maintenance_skill_ids(self, obj):
        return list(
            obj.maintenance_skills.values_list("id", flat=True)
        )

    class Meta:
        model = User
        fields = [
            "id",
            "username",
            "first_name",
            "last_name",
            "email",
            "role",
            "is_active",
            "maintenance_skill_ids",
        ]
        read_only_fields = ["id", "maintenance_skill_ids"]

    def validate_username(self, value):
        request = self.context.get("request")

        if request and request.user.is_authenticated:
            if not (
                request.user.is_superuser
                or request.user.role == User.Role.MANAGER
            ):
                if value != request.user.username:
                    raise serializers.ValidationError(
                        "You are not allowed to change your username."
                    )

        return value

    def validate_role(self, value):
        user = self.instance

        if (
            user
            and hasattr(user, "employee_profile")
            and value != user.role
        ):
            raise serializers.ValidationError(
                "Employee role cannot be changed from Users. "
                "Manage the employee through the Employees section."
            )

        request = self.context.get("request")

        if request and request.user.is_authenticated:
            if not (
                request.user.is_superuser
                or request.user.role == User.Role.MANAGER
            ):
                if value != request.user.role:
                    raise serializers.ValidationError(
                        "You are not allowed to change your role."
                    )

        return value

    def validate_is_active(self, value):
        user = self.instance

        if (
            user
            and hasattr(user, "employee_profile")
            and value != user.is_active
        ):
            raise serializers.ValidationError(
                "Employee status cannot be changed from Users. "
                "Manage the employee through the Employees section."
            )

        request = self.context.get("request")

        if request and request.user.is_authenticated:
            if not (
                request.user.is_superuser
                or request.user.role == User.Role.MANAGER
            ):
                if value != request.user.is_active:
                    raise serializers.ValidationError(
                        "You are not allowed to change your active status."
                    )

        return value

class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True, required=True)
    new_password = serializers.CharField(
        write_only=True,
        required=True,
        min_length=8,
    )
    confirm_password = serializers.CharField(write_only=True, required=True)

    def validate(self, attrs):
        if attrs["new_password"] != attrs["confirm_password"]:
            raise serializers.ValidationError(
                {"confirm_password": "New passwords do not match."}
            )

        user = self.context["request"].user
        validate_password(attrs["new_password"], user=user)

        return attrs

    @transaction.atomic
    def save(self, **kwargs):
        request = self.context["request"]

        # کاربر را قفل می‌کنیم تا درخواست‌های هم‌زمان تغییر رمز پشت سر هم اجرا شوند.
        user = User.objects.select_for_update().get(pk=request.user.pk)

        # رمز فعلی را داخل تراکنش و بعد از گرفتن قفل دوباره بررسی می‌کنیم.
        if not user.check_password(self.validated_data["current_password"]):
            raise serializers.ValidationError(
                {"current_password": "Current password is incorrect."}
            )

        user.set_password(self.validated_data["new_password"])
        user.save(update_fields=["password"])

        # تمام Refresh Tokenهای ثبت‌شده قبلی کاربر را باطل می‌کنیم.
        outstanding_tokens = OutstandingToken.objects.filter(user=user)

        for token in outstanding_tokens:
            BlacklistedToken.objects.get_or_create(token=token)

        return user

class MyTokenObtainPairSerializer(TokenObtainPairSerializer):
    @classmethod
    def get_token(cls, user):
        token = super().get_token(user)

        token["username"] = user.username
        token["role"] = user.role

        return token


class MaintenanceSkillSerializer(serializers.ModelSerializer):
    class Meta:
        model = MaintenanceSkill
        fields = [
            "id",
            "name",
            "description",
        ]