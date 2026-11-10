from django.db.models.deletion import ProtectedError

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
        guest = self.get_object()

        try:
            self.perform_destroy(guest)

        except ProtectedError:
            return Response(
                {
                    "detail": (
                        "This guest cannot be deleted because "
                        "related historical records exist."
                    )
                },
                status=status.HTTP_409_CONFLICT,
            )

        return Response(status=status.HTTP_204_NO_CONTENT)