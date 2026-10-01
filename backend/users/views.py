from django.shortcuts import render

# Create your views here.
from rest_framework import viewsets
from rest_framework_simplejwt.views import TokenObtainPairView
from .models import User
from .serializers import UserSerializer,MyTokenObtainPairSerializer
from users.permissions import IsManager


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [IsManager]

class MyTokenObtainPairView(TokenObtainPairView):
    serializer_class = MyTokenObtainPairSerializer