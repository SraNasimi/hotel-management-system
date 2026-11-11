from rest_framework import serializers

from .models import Guest


class GuestSerializer(serializers.ModelSerializer):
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