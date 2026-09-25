from rest_framework import serializers
from .models import GuestRequest


class GuestRequestSerializer(serializers.ModelSerializer):
    class Meta:
        model = GuestRequest
        fields = "__all__"