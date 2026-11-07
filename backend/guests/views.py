from rest_framework import status, viewsets
from rest_framework.response import Response

from .models import Guest
from .serializers import GuestSerializer
from users.permissions import IsManagerOrReception


class GuestViewSet(viewsets.ModelViewSet):
    queryset = Guest.objects.all().order_by("-created_at", "-id")
    serializer_class = GuestSerializer
    permission_classes = [IsManagerOrReception]

    def destroy(self, request, *args, **kwargs):
        return Response(
            {
                "detail": (
                    "Guest records cannot be deleted because "
                    "they may contain reservation history."
                )
            },
            status=status.HTTP_405_METHOD_NOT_ALLOWED,
        )