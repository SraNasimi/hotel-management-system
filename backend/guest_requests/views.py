from django.db import transaction
from django.db.models import Q

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.mixins import (
    ListModelMixin,
    RetrieveModelMixin,
)
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from .models import GuestRequest
from .serializers import GuestRequestSerializer
from django.utils import timezone


class GuestRequestPermission(BasePermission):
    """
    Managers and Reception can manage all guest requests.

    Housekeeping can process CLEANING and SUPPLIES requests.
    Maintenance can process MAINTENANCE requests.

    Department staff can access unassigned requests or requests
    assigned to themselves. Only Managers and Reception can cancel
    requests. Guest requests cannot be deleted.
    """

    STAFF_ROLES = ["HOUSEKEEPING", "MAINTENANCE"]
    MANAGEMENT_ROLES = ["MANAGER", "RECEPTION"]

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        role = getattr(user, "role", None)
        current_action = getattr(view, "action", None)

        if role in self.MANAGEMENT_ROLES:
            return True

        if role in self.STAFF_ROLES:
            return current_action in [
                "list",
                "retrieve",
                "start",
                "complete",
            ]

        return False


class GuestRequestViewSet(
    viewsets.GenericViewSet,
    ListModelMixin,
    RetrieveModelMixin,
):
    queryset = GuestRequest.objects.all().order_by(
        "-created_at",
        "-id",
    )
    serializer_class = GuestRequestSerializer
    permission_classes = [GuestRequestPermission]

    def get_queryset(self):
        user = self.request.user
        role = getattr(user, "role", None)

        queryset = GuestRequest.objects.all().order_by(
            "-created_at",
            "-id",
        )

        if role in ["MANAGER", "RECEPTION"]:
            return queryset

        if role == "HOUSEKEEPING":
            return queryset.filter(
                request_type__in=[
                    GuestRequest.RequestType.CLEANING,
                    GuestRequest.RequestType.SUPPLIES,
                ]
            ).filter(
                Q(assigned_to__isnull=True)
                | Q(assigned_to=user)
            )

        if role == "MAINTENANCE":
            return queryset.filter(
                request_type=GuestRequest.RequestType.MAINTENANCE
            ).filter(
                Q(assigned_to__isnull=True)
                | Q(assigned_to=user)
            )

        return queryset.none()

    def get_locked_guest_request(self):
        """
        Retrieve the request through the user's permitted queryset,
        then lock its database row for the current transaction.
        """
        guest_request = self.get_object()

        return GuestRequest.objects.select_for_update().get(
            pk=guest_request.pk
        )

    @transaction.atomic
    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        guest_request = self.get_locked_guest_request()
        role = getattr(request.user, "role", None)

        if guest_request.status != GuestRequest.Status.PENDING:
            return Response(
                {
                    "detail": (
                        "Only pending guest requests can be started."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if role in ["HOUSEKEEPING", "MAINTENANCE"]:
            if (
                guest_request.assigned_to_id is not None
                and guest_request.assigned_to_id != request.user.id
            ):
                return Response(
                    {
                        "detail": (
                            "This request is assigned to another employee."
                        )
                    },
                    status=status.HTTP_403_FORBIDDEN,
                )

            guest_request.assigned_to = request.user

        guest_request.status = GuestRequest.Status.IN_PROGRESS
        guest_request.save(
            update_fields=["status", "assigned_to"]
        )

        return Response(
            GuestRequestSerializer(guest_request).data,
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        guest_request = self.get_locked_guest_request()
        role = getattr(request.user, "role", None)

        if guest_request.status != GuestRequest.Status.IN_PROGRESS:
            return Response(
                {
                    "detail": (
                        "Only in-progress guest requests "
                        "can be completed."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (
            role in ["HOUSEKEEPING", "MAINTENANCE"]
            and guest_request.assigned_to_id != request.user.id
        ):
            return Response(
                {
                    "detail": (
                        "You can only complete requests "
                        "assigned to you."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

        guest_request.complete_request(actor=request.user)

        return Response(
            GuestRequestSerializer(guest_request).data,
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    @action(detail=True, methods=["post"], url_path="cancel")
    def cancel(self, request, pk=None):
        guest_request = self.get_locked_guest_request()
        role = getattr(request.user, "role", None)

        if role not in ["MANAGER", "RECEPTION"]:
            return Response(
                {
                    "detail": (
                        "Only Managers and Reception can cancel "
                        "guest requests."
                    )
                },
                status=status.HTTP_403_FORBIDDEN,
            )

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
        guest_request.completed_at = None
        guest_request.cancelled_at = timezone.now()
        guest_request.save(
            update_fields=["status", "completed_at", "cancelled_at"]
        )

        return Response(
            GuestRequestSerializer(guest_request).data,
            status=status.HTTP_200_OK,
        )