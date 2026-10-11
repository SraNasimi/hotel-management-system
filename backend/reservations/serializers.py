from rest_framework import serializers
from .models import Reservation

class ReservationSerializer(serializers.ModelSerializer):
    guest_name = serializers.SerializerMethodField()
    room_number = serializers.SerializerMethodField()

    def validate(self, attrs):
        if self.instance:
            reservation_data = {
                "guest": attrs.get("guest", self.instance.guest),
                "room": attrs.get("room", self.instance.room),
                "check_in": attrs.get("check_in", self.instance.check_in),
                "check_out": attrs.get("check_out", self.instance.check_out),
                "number_of_guests": attrs.get(
                    "number_of_guests",
                    self.instance.number_of_guests,
                ),
                "total_amount": attrs.get(
                    "total_amount",
                    self.instance.total_amount,
                ),
                "status": attrs.get("status", self.instance.status),
                "notes": attrs.get("notes", self.instance.notes),
            }
            reservation = Reservation(**reservation_data)
            reservation.pk = self.instance.pk
        else:
            reservation = Reservation(**attrs)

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