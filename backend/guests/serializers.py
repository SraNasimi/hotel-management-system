from rest_framework import serializers

from .models import Guest
from validators import validate_phone, validate_national_id


class GuestSerializer(serializers.ModelSerializer):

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
        model = Guest
        fields = [
            "id",
            "first_name",
            "last_name",
            "phone",
            "email",
            "national_id",
            "nationality",
            "notes",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
        ]