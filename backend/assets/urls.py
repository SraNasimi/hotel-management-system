from rest_framework.routers import DefaultRouter

from .views import (
    AssetViewSet,
    AssetHistoryViewSet,
    PreventiveMaintenancePlanViewSet,
    PreventiveMaintenanceRecordViewSet,
)

router = DefaultRouter()

router.register("assets", AssetViewSet, basename="asset")
router.register("asset-history", AssetHistoryViewSet, basename="asset-history")
router.register(
    "preventive-maintenance-plans",
    PreventiveMaintenancePlanViewSet,
    basename="preventive-maintenance-plan",
)
router.register(
    "preventive-maintenance-records",
    PreventiveMaintenanceRecordViewSet,
    basename="preventive-maintenance-record",
)

urlpatterns = router.urls