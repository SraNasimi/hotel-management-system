from django.db import transaction
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework.permissions import AllowAny
from rest_framework.throttling import SimpleRateThrottle
from rest_framework.exceptions import MethodNotAllowed

from .models import Employee
from .serializers import (
    EmployeeSerializer,
    EmployeeActivationSerializer,
)
from users.models import User
from users.permissions import IsManager
from hotel_timeline.utils import create_timeline_event


class EmployeeViewSet(viewsets.ModelViewSet):
    queryset = Employee.objects.all().order_by("-created_at", "-id")
    serializer_class = EmployeeSerializer
    permission_classes = [IsManager]

    # ثبت اتمیک کارمند و رویداد Timeline
    @transaction.atomic
    def perform_create(self, serializer):
        role = serializer.validated_data.get("role")

        if not role:
            raise ValidationError({
                "role": "Please select an employee role."
            })

        if role not in User.Role.values:
            raise ValidationError({
                "role": "Invalid employee role."
            })

        employee = serializer.save(user=None)

        create_timeline_event(
            title="Employee Registered",
            description=(
                f"Employee '{employee.first_name} "
                f"{employee.last_name}' was registered "
                "and is waiting for account activation."
            ),
            event_type="EMPLOYEE",
            actor=self.request.user,
        )

    # تغییر اتمیک وضعیت کارمند، حساب کاربری و رویداد Timeline
    @transaction.atomic
    @action(detail=True, methods=["post"])
    def toggle_status(self, request, pk=None):
        employee = self.get_object()
        if employee.user_id == request.user.id:
            raise PermissionDenied(
                "You cannot change the status of your own employee account."
            )

        employee.is_active = not employee.is_active
        employee.save(update_fields=["is_active"])

        if employee.user:
            employee.user.is_active = employee.is_active
            employee.user.save(update_fields=["is_active"])

        employee_name = (
            employee.user.get_full_name()
            if employee.user
            else (
                f"{employee.first_name} "
                f"{employee.last_name}"
            ).strip()
            or f"Employee #{employee.id}"
        )

        status_text = (
            "activated" if employee.is_active else "deactivated"
        )

        create_timeline_event(
            title="Employee Status Changed",
            description=(
                f"Employee '{employee_name}' was {status_text}."
            ),
            event_type="EMPLOYEE",
            actor=request.user,
        )

        return Response({
            "id": employee.id,
            "is_active": employee.is_active,
        })

    def destroy(self, request, *args, **kwargs):
        raise MethodNotAllowed(
            "DELETE",
            detail="Employee records cannot be deleted. Deactivate the employee instead."
        )

class EmployeeActivationRateThrottle(SimpleRateThrottle):
    scope = "employee_activation"

    def get_cache_key(self, request, view):
        return self.cache_format % {
            "scope": self.scope,
            "ident": self.get_ident(request),
        }


class EmployeeActivationView(APIView):
    permission_classes = [AllowAny]
    throttle_classes = [EmployeeActivationRateThrottle]

    def post(self, request):
        serializer = EmployeeActivationSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)

        user = serializer.save()

        return Response({
            "detail": "Account activated successfully.",
            "username": user.username,
            "role": user.role,
        }, status=201)