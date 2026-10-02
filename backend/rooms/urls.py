from rest_framework.routers import DefaultRouter
from .views import RoomViewSet, PublicRoomViewSet


router = DefaultRouter()

router.register(
    "rooms",
    RoomViewSet,
    basename="room"
)

router.register(
    "public-rooms",
    PublicRoomViewSet,
    basename="public-room"
)

urlpatterns = router.urls