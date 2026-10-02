from rest_framework.routers import DefaultRouter
from .views import ReviewViewSet, PublicReviewViewSet


router = DefaultRouter()

router.register("reviews", ReviewViewSet, basename="review")
router.register(
    "public-reviews",
    PublicReviewViewSet,
    basename="public-review"
)

urlpatterns = router.urls