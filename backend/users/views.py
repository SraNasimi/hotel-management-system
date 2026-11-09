from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.response import Response
from rest_framework_simplejwt.views import TokenObtainPairView
from rest_framework.permissions import IsAuthenticated
from rest_framework.throttling import AnonRateThrottle
from rest_framework import status
from rest_framework_simplejwt.tokens import RefreshToken
from rest_framework.views import APIView
from rest_framework_simplejwt.exceptions import TokenError

from .models import User, MaintenanceSkill
from .serializers import (
    UserSerializer,
    ChangePasswordSerializer,
    MyTokenObtainPairSerializer,
    MaintenanceSkillSerializer,
)
from users.permissions import IsManager, IsManagerOrReception


class UserViewSet(viewsets.ModelViewSet):
    queryset = User.objects.all()
    serializer_class = UserSerializer
    permission_classes = [IsManager]

    def destroy(self, request, *args, **kwargs):
        user = self.get_object()

        is_employee_account = User.objects.filter(
            pk=user.pk,
            employee_profile__isnull=False,
        ).exists()

        if is_employee_account:
            from rest_framework.exceptions import ValidationError

            raise ValidationError({
                "detail": (
                    "This account belongs to an employee. "
                    "Deactivate the employee instead of deleting the account."
                )
            })

        return super().destroy(request, *args, **kwargs)

    @action(
        detail=False,
        methods=["get", "patch"],
        url_path="me",
        permission_classes=[IsAuthenticated],
    )
    def me(self, request):
        user = request.user

        if request.method == "GET":
            serializer = self.get_serializer(user)
            return Response(serializer.data)

        serializer = self.get_serializer(
            user,
            data=request.data,
            partial=True,
        )
        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(serializer.data)

    @action(
        detail=False,
        methods=["post"],
        url_path="change-password",
        permission_classes=[IsAuthenticated],
    )
    def change_password(self, request):
        serializer = ChangePasswordSerializer(
            data=request.data,
            context={"request": request},
        )

        serializer.is_valid(raise_exception=True)
        serializer.save()

        return Response(
            {"detail": "Password changed successfully."}
        )


class TaskAssigneeViewSet(viewsets.ReadOnlyModelViewSet):
    serializer_class = UserSerializer
    permission_classes = [IsManagerOrReception]

    def get_queryset(self):
        queryset = User.objects.filter(
            is_active=True,
            role__in=[
                User.Role.HOUSEKEEPING,
                User.Role.MAINTENANCE,
                User.Role.INVENTORY,
            ],
        )

        skill_id = self.request.query_params.get("skill")

        if skill_id:
            try:
                skill_id = int(skill_id)
            except (ValueError, TypeError):
                return User.objects.none()

            queryset = queryset.filter(
                role=User.Role.MAINTENANCE,
                maintenance_skills__id=skill_id,
            )

        return queryset.order_by(
            "first_name",
            "last_name",
            "username",
        ).distinct()


class MaintenanceSkillViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = MaintenanceSkill.objects.all().order_by("name")
    serializer_class = MaintenanceSkillSerializer
    permission_classes = [IsAuthenticated]

class LogoutView(APIView):
    permission_classes = [IsAuthenticated]

    def post(self, request):
        refresh_token = request.data.get("refresh")

        if not refresh_token:
            return Response(
                {"detail": "Refresh token is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        try:
            token = RefreshToken(refresh_token)

            if str(token["user_id"]) != str(request.user.pk):
                return Response(
                    {"detail": "You cannot blacklist another user's token."},
                    status=status.HTTP_403_FORBIDDEN,
                )

            token.blacklist()
        except (TokenError, ValueError):
            return Response(
                {"detail": "Invalid or expired refresh token."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        return Response(
            {"detail": "Logout successful."},
            status=status.HTTP_205_RESET_CONTENT,
        )
    
class LoginRateThrottle(AnonRateThrottle):
    scope = "login"


class MyTokenObtainPairView(TokenObtainPairView):
    serializer_class = MyTokenObtainPairSerializer
    throttle_classes = [LoginRateThrottle]