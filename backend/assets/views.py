from datetime import timedelta

from django.db import transaction
from django.utils import timezone
from django.db.models.deletion import ProtectedError

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.permissions import BasePermission
from rest_framework.response import Response

from rooms.services import refresh_room_status
from maintenance.models import MaintenanceTicket
from notifications.models import Notification
from notifications.services import notify_user
from expenses.models import Expense

from .models import (
    Asset,
    AssetHistory,
    PreventiveMaintenancePlan,
    PreventiveMaintenanceRecord,
)
from .serializers import (
    AssetSerializer,
    AssetHistorySerializer,
    PreventiveMaintenancePlanSerializer,
    PreventiveMaintenanceRecordSerializer,
)


class IsManagerOrMaintenanceReadOnly(BasePermission):
    """
    Managers can manage assets.
    Reception and maintenance staff can read assets and history.
    """

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.role == "MANAGER":
            return True

        if user.role in ["RECEPTION", "MAINTENANCE"]:
            return request.method in ("GET", "HEAD", "OPTIONS")

        return False


class AssetViewSet(viewsets.ModelViewSet):
    queryset = Asset.objects.select_related(
        "room",
        "maintenance_skill",
    ).order_by("-created_at", "-id")

    serializer_class = AssetSerializer
    permission_classes = [IsManagerOrMaintenanceReadOnly]

    def get_queryset(self):
        """Optionally filter assets by their assigned room."""
        queryset = super().get_queryset()
        room_id = self.request.query_params.get("room")

        if room_id is not None:
            if not room_id.isdigit() or int(room_id) < 1:
                raise ValidationError({
                    "room": "A valid room ID is required."
                })

            queryset = queryset.filter(room_id=int(room_id))

        return queryset

    @transaction.atomic
    def perform_create(self, serializer):
        asset = serializer.save()

        AssetHistory.objects.create(
            asset=asset,
            action="CREATED",
            to_room=asset.room,
            description="Asset was created.",
            performed_by=self.request.user,
        )

    @transaction.atomic
    def update(self, request, *args, **kwargs):
        partial = kwargs.pop("partial", False)

        # دریافت و قفل‌کردن دارایی پیش از اعتبارسنجی
        instance = self.get_object()
        instance = Asset.objects.select_for_update().get(pk=instance.pk)

        self.check_object_permissions(request, instance)

        serializer = self.get_serializer(
            instance,
            data=request.data,
            partial=partial,
        )
        serializer.is_valid(raise_exception=True)
        self.perform_update(serializer)

        if getattr(instance, "_prefetched_objects_cache", None):
            instance._prefetched_objects_cache = {}

        return Response(serializer.data)

    @transaction.atomic
    def perform_update(self, serializer):
        old_asset = serializer.instance
        old_room = old_asset.room
        old_status = old_asset.status

        # جلوگیری از جابه‌جایی دارایی دارای تیکت تعمیر فعال
        new_room = serializer.validated_data.get("room", old_room)

        if new_room != old_room:
            active_ticket_exists = MaintenanceTicket.objects.filter(
                asset=old_asset,
                status__in=[
                    MaintenanceTicket.Status.OPEN,
                    MaintenanceTicket.Status.IN_PROGRESS,
                ],
            ).exists()

            if active_ticket_exists:
                raise ValidationError({
                    "room": (
                        "This asset cannot be moved while it has "
                        "an active maintenance ticket."
                    )
                })

        asset = serializer.save()

        if old_room != asset.room:
            AssetHistory.objects.create(
                asset=asset,
                action="MOVED",
                from_room=old_room,
                to_room=asset.room,
                description="Asset location was changed.",
                performed_by=self.request.user,
            )

        if old_status != asset.status:
            AssetHistory.objects.create(
                asset=asset,
                action="STATUS_CHANGED",
                description=(
                    f"Asset status changed from "
                    f"{old_status} to {asset.status}."
                ),
                performed_by=self.request.user,
            )

        if (
            old_status != Asset.Status.UNDER_MAINTENANCE
            and asset.status == Asset.Status.UNDER_MAINTENANCE
        ):
            if not asset.room:
                raise ValidationError({
                    "room": (
                        "The asset must be assigned to a room "
                        "before maintenance can be requested."
                    )
                })

            active_ticket_exists = MaintenanceTicket.objects.filter(
                asset=asset,
                status__in=[
                    MaintenanceTicket.Status.OPEN,
                    MaintenanceTicket.Status.IN_PROGRESS,
                ],
            ).exists()

            if not active_ticket_exists:
                skill = asset.maintenance_skill
                assigned_employee = None

                if skill:
                    assigned_employee = (
                        skill.employees.filter(
                            role="MAINTENANCE",
                            is_active=True,
                        )
                        .order_by("id")
                        .first()
                    )

                ticket = MaintenanceTicket(
                    room=asset.room,
                    asset=asset,
                    skill=skill,
                    reported_by=self.request.user,
                    assigned_to=assigned_employee,
                    title=f"Repair: {asset.name}",
                    description=(
                        f"Maintenance is required for asset "
                        f"{asset.code} - {asset.name}."
                    ),
                    priority=MaintenanceTicket.Priority.HIGH,
                    status=MaintenanceTicket.Status.OPEN,
                )
                ticket.save(actor=self.request.user)

                if assigned_employee:
                    notify_user(
                        title="Maintenance Assignment",
                        message=(
                            f"Maintenance ticket assigned to you: "
                            f"{ticket.title} — Room {asset.room.number}"
                        ),
                        notification_type=Notification.NotificationType.MAINTENANCE,
                        user=assigned_employee,
                    )

        if old_room:
            refresh_room_status(old_room)

        if (
            asset.room
            and (
                old_room is None
                or asset.room.pk != old_room.pk
            )
        ):
            refresh_room_status(asset.room)

    @transaction.atomic
    def perform_destroy(self, instance):
        if instance.status != Asset.Status.RETIRED:
            raise PermissionDenied(
                "Only retired assets can be deleted."
            )

        has_maintenance_plans = (
            instance.preventive_maintenance_plans.exists()
        )
        has_maintenance_records = (
            instance.preventive_maintenance_records.exists()
        )

        if has_maintenance_plans or has_maintenance_records:
            raise ValidationError({
                "detail": (
                    "This asset cannot be deleted because it has "
                    "preventive maintenance plans or service records."
                )
            })

        old_room = instance.room

        try:
            instance.delete()
        except ProtectedError:
            raise ValidationError({
                "detail": (
                    "This asset cannot be deleted because it has "
                    "protected maintenance records."
                )
            })

        if old_room:
            refresh_room_status(old_room)


class AssetHistoryViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = AssetHistory.objects.select_related(
        "asset",
        "from_room",
        "to_room",
        "performed_by",
    ).order_by("-created_at", "-id")

    serializer_class = AssetHistorySerializer
    permission_classes = [IsManagerOrMaintenanceReadOnly]


class PreventiveMaintenancePlanPermission(BasePermission):
    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.role == "MANAGER":
            return True

        if user.role == "MAINTENANCE":
            return view.action in {
                "list",
                "retrieve",
                "upcoming",
                "overdue",
                "record_service",
            }

        return False


class PreventiveMaintenancePlanViewSet(viewsets.ModelViewSet):
    serializer_class = PreventiveMaintenancePlanSerializer
    permission_classes = [PreventiveMaintenancePlanPermission]

    def get_queryset(self):
        queryset = (
            PreventiveMaintenancePlan.objects
            .select_related(
                "asset",
                "asset__maintenance_skill",
                "assigned_to",
                "created_by",
            )
            .prefetch_related(
                "assigned_to__maintenance_skills"
            )
            .order_by("next_due_date", "id")
        )

        user = self.request.user

        if user.role == "MAINTENANCE":
            queryset = queryset.filter(assigned_to=user)

        return queryset

    def perform_create(self, serializer):
        serializer.save(created_by=self.request.user)

    @action(detail=False, methods=["get"])
    def upcoming(self, request):
        today = timezone.localdate()
        end_date = today + timedelta(days=30)

        plans = self.get_queryset().filter(
            is_active=True,
            next_due_date__gte=today,
            next_due_date__lte=end_date,
        )

        return Response(
            self.get_serializer(plans, many=True).data
        )

    @action(detail=False, methods=["get"])
    def overdue(self, request):
        today = timezone.localdate()

        plans = self.get_queryset().filter(
            is_active=True,
            next_due_date__lt=today,
        )

        return Response(
            self.get_serializer(plans, many=True).data
        )

    @action(detail=True, methods=["post"], url_path="record-service")
    @transaction.atomic
    def record_service(self, request, pk=None):
        plan_id = self.get_object().pk

        # قفل‌کردن برنامه نگهداری
        plan = (
            PreventiveMaintenancePlan.objects
            .select_for_update()
            .get(pk=plan_id)
        )

        # قفل‌کردن دارایی مرتبط با برنامه
        asset = Asset.objects.select_for_update().get(
            pk=plan.asset_id
        )

        # اتصال دارایی قفل‌شده به برنامه برای ادامه عملیات
        plan.asset = asset

        if not plan.is_active:
            return Response(
                {"detail": "This maintenance plan is inactive."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        service_date = timezone.localdate()

        # جلوگیری از ثبت چند سرویس برای یک برنامه در یک روز
        existing_record = PreventiveMaintenanceRecord.objects.filter(
            plan=plan,
            serviced_on=service_date,
        ).exists()

        if existing_record:
            return Response(
                {
                    "detail": (
                        "A service record already exists "
                        "for this plan today."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        description = request.data.get("description", "")
        cost = request.data.get("cost", 0)

        record_data = {
            "plan": plan.pk,
            "asset": asset.pk,
            "serviced_on": service_date,
            "description": description,
            "cost": cost,
        }

        record_serializer = PreventiveMaintenanceRecordSerializer(
            data=record_data,
            context={"request": request},
        )
        record_serializer.is_valid(raise_exception=True)

        record = record_serializer.save(
            performed_by=request.user,
        )

        # فقط در صورت وجود هزینه واقعی، Expense ایجاد می‌شود
        if record.cost > 0:
            expense = Expense.objects.create(
                title=f"Preventive Maintenance: {plan.title}",
                category=Expense.Category.MAINTENANCE,
                amount=record.cost,
                description=(
                    f"Asset: {asset.code} - {asset.name}\n"
                    f"Plan: {plan.title}\n"
                    f"Service description: {record.description}"
                ),
                payment_method=Expense.PaymentMethod.CARD,
                expense_date=service_date,
                recorded_by=request.user,
            )

            record.expense = expense
            record.save(update_fields=["expense"])

        # به‌روزرسانی تاریخ سرویس و سررسید بعدی
        plan.last_service_date = service_date
        plan.next_due_date = service_date + timedelta(
            days=plan.interval_days
        )
        plan.last_generated_due_date = plan.next_due_date

        plan.save(
            update_fields=[
                "last_service_date",
                "next_due_date",
                "last_generated_due_date",
                "updated_at",
            ]
        )

        # ثبت سابقه سرویس در تاریخچه دارایی
        AssetHistory.objects.create(
            asset=asset,
            action="PREVENTIVE_SERVICE",
            description=(
                f"Preventive service '{plan.title}' completed "
                f"on {service_date}."
            ),
            performed_by=request.user,
        )

        return Response(
            {
                "plan": self.get_serializer(plan).data,
                "record": PreventiveMaintenanceRecordSerializer(
                    record,
                    context={"request": request},
                ).data,
            },
            status=status.HTTP_201_CREATED,
        )


class PreventiveMaintenanceRecordPermission(BasePermission):
    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        if user.role == "MANAGER":
            return True

        if user.role == "MAINTENANCE":
            return view.action in {"list", "retrieve"}

        return False


class PreventiveMaintenanceRecordViewSet(
    viewsets.ReadOnlyModelViewSet
):
    serializer_class = PreventiveMaintenanceRecordSerializer
    permission_classes = [PreventiveMaintenanceRecordPermission]

    def get_queryset(self):
        queryset = PreventiveMaintenanceRecord.objects.select_related(
            "plan",
            "asset",
            "performed_by",
        ).order_by("-serviced_on", "-id")

        user = self.request.user

        if user.role == "MAINTENANCE":
            queryset = queryset.filter(
                plan__assigned_to=user
            )

        return queryset
