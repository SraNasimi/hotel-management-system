from rest_framework import serializers
from .models import Reservation


class ReservationSerializer(serializers.ModelSerializer):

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

    class Meta:
        model = Reservation
        fields = "__all__"