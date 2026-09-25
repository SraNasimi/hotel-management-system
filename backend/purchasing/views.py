from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from .models import PurchaseRequest
from .serializers import PurchaseRequestSerializer
from users.permissions import IsManagerOrInventory

class PurchaseRequestViewSet(viewsets.ModelViewSet):
    queryset = PurchaseRequest.objects.all()
    serializer_class = PurchaseRequestSerializer
    permission_classes = [IsManagerOrInventory]