from rest_framework import serializers
from .models import TimelineEvent


class TimelineEventSerializer(serializers.ModelSerializer):
    actor_name = serializers.SerializerMethodField()

    class Meta:
        model = TimelineEvent
        fields = "__all__"

    def get_actor_name(self, obj):
        if not obj.actor:
            return None

        return obj.actor.get_full_name() or obj.actor.username