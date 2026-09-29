from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from .models import Guest
from .serializers import GuestSerializer
from users.permissions import IsManagerOrReception


class GuestViewSet(viewsets.ModelViewSet):
    queryset = Guest.objects.all().order_by("-created_at" , "-id")
    serializer_class = GuestSerializer
    permission_classes = [IsManagerOrReception]