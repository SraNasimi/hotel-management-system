from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from .models import GuestRequest
from .serializers import GuestRequestSerializer
from users.permissions import IsManagerOrReception


class GuestRequestViewSet(viewsets.ModelViewSet):
    queryset = GuestRequest.objects.all()
    serializer_class = GuestRequestSerializer
    permission_classes = [IsManagerOrReception]