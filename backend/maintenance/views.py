from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from .models import MaintenanceTicket
from .serializers import MaintenanceTicketSerializer
from users.permissions import IsManagerOrMaintenance


class MaintenanceTicketViewSet(viewsets.ModelViewSet):
    queryset = MaintenanceTicket.objects.all()
    serializer_class = MaintenanceTicketSerializer
    permission_classes = [IsManagerOrMaintenance]