from rest_framework.routers import DefaultRouter
from .views import GuestRequestViewSet


router = DefaultRouter()
router.register("guest-requests", GuestRequestViewSet, basename="guest-request")

urlpatterns = router.urls