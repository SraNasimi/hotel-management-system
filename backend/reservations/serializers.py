from rest_framework import serializers
from .models import Reservation


class ReservationSerializer(serializers.ModelSerializer):
    guest_name = serializers.SerializerMethodField()
    room_number = serializers.SerializerMethodField()

    def validate(self, attrs):
        reservation = Reservation(**attrs)

        if self.instance:
            reservation.pk = self.instance.pk

        if reservation.number_of_guests > reservation.room.capacity:
            raise serializers.ValidationError(
                "Number of guests exceeds the room capacity."
            )

        reservation.clean()

        return attrs

    def get_guest_name(self, obj):
        if not obj.guest:
            return "-"

        return f"{obj.guest.first_name} {obj.guest.last_name}".strip()

    def get_room_number(self, obj):
        if not obj.room:
            return "-"

        return obj.room.number

    class Meta:
        model = Reservation
        fields = "__all__"
        read_only_fields = [
            "status",
            "total_amount",
            "created_at",
        ]