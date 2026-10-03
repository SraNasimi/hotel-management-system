from rest_framework import viewsets
from rest_framework.permissions import IsAuthenticated

from .models import TimelineEvent
from .serializers import TimelineEventSerializer


class TimelineEventViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = TimelineEvent.objects.all().order_by(
        "-created_at",
        "-id"
    )
    serializer_class = TimelineEventSerializer
    permission_classes = [IsAuthenticated]