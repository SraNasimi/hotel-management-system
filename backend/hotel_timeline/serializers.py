from rest_framework import serializers

from .models import TimelineEvent


class TimelineEventSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = TimelineEvent
        fields = [
            "id",
            "title",
            "description",
            "event_type",
            "room_number",
            "actor",
            "actor_name",
            "created_at",
        ]
        read_only_fields = [
            "id",
            "created_at",
        ]

    def get_actor_name(self, obj):
        if not obj.actor:
            return None

        return obj.actor.get_full_name() or obj.actor.username