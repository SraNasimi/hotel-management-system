from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import EmployeeViewSet, EmployeeActivationView

router = DefaultRouter()
router.register("employees", EmployeeViewSet, basename="employee")

urlpatterns = [
    path(
    "activate-account/",
    EmployeeActivationView.as_view(),
    name="employee-activation",
    ),
    *router.urls,
    ]