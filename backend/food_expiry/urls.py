from rest_framework.routers import DefaultRouter

from .views import (
    FoodViewSet,
    FoodItemViewSet,
    FoodStockViewSet,
    FoodStockMovementViewSet,
)


router = DefaultRouter()


router.register(
    "foods",
    FoodViewSet,
    basename="food"
)


router.register(
    "food-items",
    FoodItemViewSet,
    basename="food-item"
)


router.register(
    "food-stocks",
    FoodStockViewSet,
    basename="food-stock"
)


router.register(
    "food-stock-movements",
    FoodStockMovementViewSet,
    basename="food-stock-movement"
)


urlpatterns = router.urls