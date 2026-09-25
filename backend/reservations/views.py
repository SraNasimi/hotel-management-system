from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from .models import Reservation
from .serializers import ReservationSerializer
from users.permissions import IsManagerOrReception


class ReservationViewSet(viewsets.ModelViewSet):
    queryset = Reservation.objects.all()
    serializer_class = ReservationSerializer
    permission_classes = [IsManagerOrReception]