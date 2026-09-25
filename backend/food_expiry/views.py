from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from .models import FoodItem
from .serializers import FoodItemSerializer
from users.permissions import IsManagerOrInventory


class FoodItemViewSet(viewsets.ModelViewSet):
    queryset = FoodItem.objects.all()
    serializer_class = FoodItemSerializer
    permission_classes = [IsManagerOrInventory]