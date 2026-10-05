from rest_framework import serializers
from .models import Task


class TaskSerializer(serializers.ModelSerializer):
    assigned_to_name = serializers.SerializerMethodField()

    class Meta:
        model = Task
        fields = "__all__"
        read_only_fields = ["created_by"]

    def get_assigned_to_name(self, obj):
        if not obj.assigned_to:
            return None

        full_name = f"{obj.assigned_to.first_name} {obj.assigned_to.last_name}".strip()

        return full_name or obj.assigned_to.username