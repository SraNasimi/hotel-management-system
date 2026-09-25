from rest_framework.routers import DefaultRouter
from .views import MaintenanceTicketViewSet


router = DefaultRouter()
router.register("maintenance", MaintenanceTicketViewSet, basename="maintenance")

urlpatterns = router.urls