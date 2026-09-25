from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from .models import HousekeepingTask
from .serializers import HousekeepingTaskSerializer
from users.permissions import IsManagerOrHousekeeping


class HousekeepingTaskViewSet(viewsets.ModelViewSet):
    queryset = HousekeepingTask.objects.all()
    serializer_class = HousekeepingTaskSerializer
    permission_classes = [IsManagerOrHousekeeping]