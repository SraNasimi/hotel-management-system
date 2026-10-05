from rest_framework.routers import DefaultRouter

from .views import AssetViewSet, AssetHistoryViewSet


router = DefaultRouter()

router.register("assets", AssetViewSet, basename="asset")
router.register("asset-history", AssetHistoryViewSet, basename="asset-history")

urlpatterns = router.urls