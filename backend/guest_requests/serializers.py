
from rest_framework import serializers
from .models import GuestRequest


class GuestRequestSerializer(serializers.ModelSerializer):
    guest_name = serializers.SerializerMethodField()

    def get_guest_name(self, obj):
        first_name = obj.guest.first_name or ""
        last_name = obj.guest.last_name or ""
        full_name = f"{first_name} {last_name}".strip()
        return full_name or f"Guest #{obj.guest_id}"

    class Meta:
        model = GuestRequest
        fields = "__all__"
