"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path,include
from rest_framework_simplejwt.views import TokenRefreshView
from users.views import MyTokenObtainPairView
from .dashboard import DashboardView

urlpatterns = [
    path("admin/", admin.site.urls),
    path("api/token/", MyTokenObtainPairView.as_view(), name="token_obtain_pair"),
    path("api/token/refresh/", TokenRefreshView.as_view(), name="token_refresh"),
    path("api/dashboard/", DashboardView.as_view(), name="dashboard"),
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
