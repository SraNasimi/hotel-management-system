from rest_framework import serializers
from .models import Room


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
        ]
        read_only_fields = ["status"]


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
            "status",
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