from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    UserViewSet,
    MaintenanceSkillViewSet,
    TaskAssigneeViewSet,
    LogoutView,
)

router = DefaultRouter()

router.register(
    "users/maintenance-skills",
    MaintenanceSkillViewSet,
    basename="maintenance-skill",
)

router.register(
    "users/task-assignees",
    TaskAssigneeViewSet,
    basename="task-assignee",
)

router.register(
    "users",
    UserViewSet,
    basename="user",
)

urlpatterns = [
    path("users/logout/", LogoutView.as_view(), name="logout"),
] + router.urls