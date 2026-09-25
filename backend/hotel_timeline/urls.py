from rest_framework.routers import DefaultRouter
from .views import TimelineEventViewSet


router = DefaultRouter()
router.register("timeline", TimelineEventViewSet, basename="timeline")

urlpatterns = router.urls