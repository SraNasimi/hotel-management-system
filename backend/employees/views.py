from django.shortcuts import render

from rest_framework import viewsets
from .models import Employee
from .serializers import EmployeeSerializer
from users.permissions import IsManager
from rest_framework.decorators import action
from rest_framework.response import Response
from hotel_timeline.utils import create_timeline_event


class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.all().order_by("-created_at", "-id")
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

        employee_name = (
            employee.user.get_full_name()
            if employee.user
            else f"Employee #{employee.id}"
        )

        status_text = "activated" if employee.is_active else "deactivated"

        create_timeline_event(
            title="Employee Status Changed",
            description=f"Employee '{employee_name}' was {status_text}.",
            event_type="EMPLOYEE",
            actor=request.user,
        )

        return Response({
            "id": employee.id,
            "is_active": employee.is_active,
        })