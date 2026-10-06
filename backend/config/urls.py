"""
URL configuration for config project.

The urlpatterns list routes URLs to views.
"""

from django.contrib import admin
from django.urls import path, include
from rest_framework_simplejwt.views import TokenRefreshView

from users.views import MyTokenObtainPairView
from .dashboard import DashboardView

urlpatterns = [
    path("admin/", admin.site.urls),

    # Authentication
    path(
        "api/token/",
        MyTokenObtainPairView.as_view(),
        name="token_obtain_pair",
    ),
    path(
        "api/token/refresh/",
        TokenRefreshView.as_view(),
        name="token_refresh",
    ),

    # Dashboard & Reports
    path(
        "api/dashboard/",
        DashboardView.as_view(),
        name="dashboard",
    ),

    # API routes
    path("api/", include("rooms.urls")),
    path("api/", include("guests.urls")),
    path("api/", include("reservations.urls")),
    path("api/", include("housekeeping.urls")),
    path("api/", include("maintenance.urls")),
    path("api/", include("inventory.urls")),
    path("api/", include("notifications.urls")),
    path("api/", include("employees.urls")),
    path("api/", include("tasks.urls")),
    path("api/", include("purchasing.urls")),
    path("api/", include("users.urls")),
    path("api/", include("food_expiry.urls")),
    path("api/", include("guest_requests.urls")),
    path("api/", include("expenses.urls")),
    path("api/", include("reviews.urls")),
    path("api/", include("hotel_timeline.urls")),
    path("api/", include("assets.urls")),
]