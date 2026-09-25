from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from .models import TimelineEvent
from .serializers import TimelineEventSerializer


class TimelineEventViewSet(viewsets.ModelViewSet):
    queryset = TimelineEvent.objects.all()
    serializer_class = TimelineEventSerializer