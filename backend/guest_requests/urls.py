
from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import GuestRequestViewSet
from .public_views import (
    PublicGuestRequestView,
    PublicGuestRequestTrackingView,
)

router = DefaultRouter()
router.register(
    "guest-requests",
    GuestRequestViewSet,
    basename="guest-request",
)

urlpatterns = [
    path(
        "public-guest-requests/",
        PublicGuestRequestView.as_view(),
        name="public-guest-request",
    ),
    path(
        "public-guest-requests/track/<str:tracking_code>/",
        PublicGuestRequestTrackingView.as_view(),
        name="public-guest-request-track",
    ),
]

urlpatterns += router.urls
