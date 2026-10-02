from rest_framework import serializers
from .models import Review


class ReviewSerializer(serializers.ModelSerializer):
    guest_name = serializers.SerializerMethodField()
    room_number = serializers.SerializerMethodField()

    class Meta:
        model = Review
        fields = [
            "id",
            "guest",
            "guest_name",
            "room",
            "room_number",
            "rating",
            "comment",
            "is_published",
            "staff_reply",
            "replied_at",
            "created_at",
        ]

    def get_guest_name(self, obj):
        if not obj.guest:
            return "-"

        return f"{obj.guest.first_name} {obj.guest.last_name}".strip()

    def get_room_number(self, obj):
        if not obj.room:
            return "-"

        return obj.room.number