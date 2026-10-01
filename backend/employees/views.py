from django.shortcuts import render

from rest_framework import viewsets
from .models import Employee
from .serializers import EmployeeSerializer
from users.permissions import IsManager
from rest_framework.decorators import action
from rest_framework.response import Response


class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.all().order_by("-created_at","-id")
    serializer_class = EmployeeSerializer
    permission_classes = [IsManager]

    @action(detail=True, methods=["post"])
    def toggle_status(self, request, pk=None):
        employee = self.get_object()
        employee.is_active = not employee.is_active
        employee.save(update_fields=["is_active"])
        if employee.user:
            employee.user.is_active = employee.is_active
            employee.user.save(update_fields=["is_active"])

        return Response({
            "id": employee.id,
            "is_active": employee.is_active,
        })