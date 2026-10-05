from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import GuestRequest
from .serializers import GuestRequestSerializer
from users.permissions import IsManagerOrReception


class GuestRequestViewSet(
    viewsets.GenericViewSet,
    viewsets.mixins.ListModelMixin,
    viewsets.mixins.RetrieveModelMixin,
    viewsets.mixins.DestroyModelMixin,
):
    queryset = GuestRequest.objects.all().order_by("-created_at", "-id")
    serializer_class = GuestRequestSerializer
    permission_classes = [IsManagerOrReception]

    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        guest_request = self.get_object()

        if guest_request.status != GuestRequest.Status.PENDING:
            return Response(
                {"detail": "Only pending guest requests can be started."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        guest_request.status = GuestRequest.Status.IN_PROGRESS
        guest_request.save()

        return Response(
            GuestRequestSerializer(guest_request).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        guest_request = self.get_object()

        if guest_request.status != GuestRequest.Status.IN_PROGRESS:
            return Response(
                {"detail": "Only in-progress guest requests can be completed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        guest_request.complete_request(actor=request.user)

        return Response(
            GuestRequestSerializer(guest_request).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        guest_request = self.get_object()

        if guest_request.status in [
            GuestRequest.Status.COMPLETED,
            GuestRequest.Status.CANCELLED,
        ]:
            return Response(
                {
                    "detail": (
                        "Completed or cancelled guest requests "
                        "cannot be cancelled."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        guest_request.status = GuestRequest.Status.CANCELLED
        guest_request.save(update_fields=["status"])

        return Response(
            GuestRequestSerializer(guest_request).data,
            status=status.HTTP_200_OK,
        )

    def destroy(self, request, *args, **kwargs):
        guest_request = self.get_object()

        if guest_request.status not in [
            GuestRequest.Status.COMPLETED,
            GuestRequest.Status.CANCELLED,
        ]:
            return Response(
                {
                    "detail": "Only completed or cancelled guest requests can be deleted."
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        return super().destroy(request, *args, **kwargs)