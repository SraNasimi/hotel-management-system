from django.contrib.auth import password_validation
from django.contrib.auth.password_validation import validate_password
from django.db import transaction

from rest_framework import serializers

from users.models import User
from .models import Employee
from validators import validate_phone, validate_national_id


class EmployeeSerializer(serializers.ModelSerializer):

    phone = serializers.CharField(
        validators=[validate_phone],
        trim_whitespace=False,
    )

    national_id = serializers.CharField(
        required=False,
        allow_blank=True,
        validators=[validate_national_id],
        trim_whitespace=False,
    )

    class Meta:
        model = Employee
        fields = "__all__"
        read_only_fields = [
            "id",
            "user",
            "activation_code",
            "is_active",
            "created_at",
        ]

    # جلوگیری از تغییر نقش پس از اتصال حساب کاربری
    def validate(self, attrs):
        employee = self.instance

        if (
            employee
            and employee.user_id is not None
            and "role" in attrs
            and attrs["role"] != employee.role
        ):
            raise serializers.ValidationError({
                "role": (
                    "Employee role cannot be changed "
                    "after account activation."
                )
            })

        return attrs


class EmployeeActivationSerializer(serializers.Serializer):

    activation_code = serializers.CharField(
        write_only=True,
        trim_whitespace=True,
    )

    username = serializers.CharField(
        max_length=150,
        trim_whitespace=True,
    )

    email = serializers.EmailField(
        required=False,
        allow_blank=True,
    )

    password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

    confirm_password = serializers.CharField(
        write_only=True,
        trim_whitespace=False,
    )

    def validate_username(self, value):
        if User.objects.filter(username__iexact=value).exists():
            raise serializers.ValidationError(
                "This username is already taken."
            )

        return value

    def validate_activation_code(self, value):
        employee = Employee.objects.filter(
            activation_code=value,
            user__isnull=True,
        ).first()

        if employee is None:
            raise serializers.ValidationError(
                "Invalid or already used activation code."
            )

        if not employee.is_active:
            raise serializers.ValidationError(
                "This employee account has been deactivated."
            )

        return value

    def validate(self, attrs):
        if attrs["password"] != attrs["confirm_password"]:
            raise serializers.ValidationError({
                "confirm_password": "Passwords do not match."
            })

        password_validation.validate_password(
            attrs["password"]
        )

        return attrs

    @transaction.atomic
    def create(self, validated_data):
        activation_code = validated_data["activation_code"]

        employee = (
            Employee.objects.select_for_update()
            .filter(
                activation_code=activation_code,
                user__isnull=True,
            )
            .first()
        )

        if employee is None or not employee.is_active:
            raise serializers.ValidationError({
                "activation_code": (
                    "Invalid, used, or inactive activation code."
                )
            })

        username = validated_data["username"]

        if User.objects.filter(username__iexact=username).exists():
            raise serializers.ValidationError({
                "username": "This username is already taken."
            })

        user = User(
            username=username,
            email=validated_data.get("email", ""),
            first_name=employee.first_name,
            last_name=employee.last_name,
            role=employee.role,
            is_active=True,
        )

        user.set_password(validated_data["password"])
        user.save()

        employee.user = user
        employee.activation_code = None
        employee.save(
            update_fields=["user", "activation_code"]
        )

        return user