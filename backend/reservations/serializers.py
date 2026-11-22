
from rest_framework import serializers
from .models import Reservation
from django.core.exceptions import ValidationError as DjangoValidationError


class ReservationSerializer(serializers.ModelSerializer):
    guest_name = serializers.SerializerMethodField()
    room_number = serializers.SerializerMethodField()

    def validate(self, attrs):
        if self.instance:
            # هویت مهمان یک رزرو پس از ایجاد آن نباید تغییر کند.
            if "guest" in attrs and attrs["guest"] != self.instance.guest:
                raise serializers.ValidationError({
                    "guest": "The guest of an existing reservation cannot be changed."
                })

            reservation_data = {
                "guest": self.instance.guest,
                "room": attrs.get("room", self.instance.room),
                "check_in": attrs.get("check_in", self.instance.check_in),
                "check_out": attrs.get("check_out", self.instance.check_out),
                "number_of_guests": attrs.get(
                    "number_of_guests",
                    self.instance.number_of_guests,
                ),
                "notes": attrs.get("notes", self.instance.notes),
            }

            reservation = Reservation(**reservation_data)
            reservation.pk = self.instance.pk

        else:
            reservation = Reservation(**attrs)

        try:
            reservation.clean()
        except DjangoValidationError as error:
            raise serializers.ValidationError(error.messages)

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