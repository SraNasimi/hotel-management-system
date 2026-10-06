from rest_framework import viewsets
from rest_framework.pagination import PageNumberPagination

from .models import TimelineEvent
from .serializers import TimelineEventSerializer
from users.permissions import IsManager


class TimelinePagination(PageNumberPagination):
    page_size = 10
    page_size_query_param = None


class TimelineEventViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = TimelineEvent.objects.all().order_by(
        "-created_at",
        "-id"
    )
    serializer_class = TimelineEventSerializer
    permission_classes = [IsManager]
    pagination_class = TimelinePagination