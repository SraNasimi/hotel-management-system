from rest_framework.routers import DefaultRouter
from .views import UserViewSet, MaintenanceSkillViewSet


router = DefaultRouter()

router.register(
    "users/maintenance-skills",
    MaintenanceSkillViewSet,
    basename="maintenance-skill",
)

router.register(
    "users",
    UserViewSet,
    basename="user",
)

urlpatterns = router.urls