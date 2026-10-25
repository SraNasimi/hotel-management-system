
from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import GuestRequestViewSet
from .public_views import PublicGuestRequestView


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
]

urlpatterns += router.urls
