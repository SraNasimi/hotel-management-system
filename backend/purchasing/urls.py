from rest_framework.routers import DefaultRouter
from .views import PurchaseRequestViewSet


router = DefaultRouter()
router.register("purchases", PurchaseRequestViewSet, basename="purchase")

urlpatterns = router.urls