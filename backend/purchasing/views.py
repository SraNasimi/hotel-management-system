from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.response import Response

from .models import PurchaseRequest
from .serializers import PurchaseRequestSerializer
from users.permissions import IsManagerOrInventory
from django.db import transaction

class PurchaseRequestViewSet(viewsets.ModelViewSet):
    queryset = PurchaseRequest.objects.all().order_by("-created_at", "-id")
    serializer_class = PurchaseRequestSerializer
    permission_classes = [IsManagerOrInventory]

    @action(detail=True, methods=["post"], url_path="approve")
    @transaction.atomic
    def approve(self, request, pk=None):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can approve purchase requests."
            )

        purchase = PurchaseRequest.objects.select_for_update().get(
            pk=self.get_object().pk
        )

        if purchase.status != PurchaseRequest.Status.PENDING:
            return Response(
                {"detail": "Only pending purchase requests can be approved."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        purchase.approve_request()

        return Response(
            PurchaseRequestSerializer(purchase).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="reject")
    @transaction.atomic
    def reject(self, request, pk=None):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can reject purchase requests."
            )

        purchase = PurchaseRequest.objects.select_for_update().get(
            pk=self.get_object().pk
        )

        if purchase.status != PurchaseRequest.Status.PENDING:
            return Response(
                {"detail": "Only pending purchase requests can be rejected."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        purchase.status = PurchaseRequest.Status.REJECTED
        purchase.save(update_fields=["status"])

        return Response(
            PurchaseRequestSerializer(purchase).data,
            status=status.HTTP_200_OK,
        )

    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can complete purchase requests."
            )

        purchase = self.get_object()

        if purchase.status != PurchaseRequest.Status.APPROVED:
            return Response(
                {"detail": "Only approved purchase requests can be completed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        purchase.complete_purchase(actor=request.user)

        return Response(
            PurchaseRequestSerializer(purchase).data,
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    def perform_update(self, serializer):
        purchase = PurchaseRequest.objects.select_for_update().get(
            pk=serializer.instance.pk
        )

        if purchase.status != PurchaseRequest.Status.PENDING:
            raise PermissionDenied(
                "Only pending purchase requests can be edited."
            )

        serializer.instance = purchase
        serializer.save()

    def perform_destroy(self, instance):
        raise PermissionDenied(
            "Purchase requests cannot be deleted. "
            "All purchase records must be preserved."
        )

    # ثبت درخواست خرید به نام کاربر احراز هویت‌شده
    @transaction.atomic
    def perform_create(self, serializer):
        serializer.save(requested_by=self.request.user)