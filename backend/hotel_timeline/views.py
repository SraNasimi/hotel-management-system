from rest_framework import viewsets

from .models import TimelineEvent
from .serializers import TimelineEventSerializer
from users.permissions import IsManager


class TimelineEventViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = TimelineEvent.objects.all().order_by(
        "-created_at",
        "-id"
    )
    serializer_class = TimelineEventSerializer
    permission_classes = [IsManager]