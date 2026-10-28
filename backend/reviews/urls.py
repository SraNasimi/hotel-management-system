
from django.urls import path
from rest_framework.routers import DefaultRouter

from .views import (
    ReviewViewSet,
    PublicReviewViewSet,
    PublicReviewSubmissionView,
)


router = DefaultRouter()

router.register(
    "reviews",
    ReviewViewSet,
    basename="review",
)

router.register(
    "public-reviews",
    PublicReviewViewSet,
    basename="public-review",
)

urlpatterns = [
    path(
        "public-reviews/submit/",
        PublicReviewSubmissionView.as_view(),
        name="public-review-submit",
    ),
]

urlpatterns += router.urls