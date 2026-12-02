
from uuid import uuid4

from django.db import transaction
from django.utils import timezone

from rest_framework import status, viewsets, mixins
from rest_framework.exceptions import PermissionDenied
from rest_framework.decorators import action
from rest_framework.response import Response

from .models import Room, RoomMaintenancePeriod
from .serializers import (
    RoomSerializer,
    PublicRoomSerializer,
    RoomMaintenancePeriodSerializer,
    StartRoomMaintenanceSerializer,
)
from .qr import create_room_qr_token, validate_room_qr_token
from .services import refresh_room_status
from users.permissions import (
    IsStaffCanViewRooms,
    IsManagerOrReception,
    IsManager,
)
from maintenance.models import MaintenanceTicket


class RoomViewSet(viewsets.ModelViewSet):
    queryset = Room.objects.all()
    serializer_class = RoomSerializer
    permission_classes = [IsStaffCanViewRooms]

    # دریافت توکن QR یا تولید توکن جدید و ابطال توکن قبلی
    @action(
        detail=True,
        methods=["get", "post"],
        url_path="qr-token",
        permission_classes=[IsManagerOrReception],
    )
    @transaction.atomic
    def qr_token(self, request, pk=None):
        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        if not room.is_active:
            raise PermissionDenied(
                "QR code is unavailable for inactive rooms."
            )

        if request.method == "POST":
            room.qr_nonce = uuid4()
            room.save(update_fields=["qr_nonce"])

        token = create_room_qr_token(room)

        return Response(
            {
                "room_id": room.pk,
                "qr_token": token,
            },
            status=status.HTTP_200_OK,
        )

    # دریافت تاریخچه کامل تعمیرات یک اتاق
    @action(
        detail=True,
        methods=["get"],
        url_path="maintenance-history",
        permission_classes=[IsManager],
    )
    def maintenance_history(self, request, pk=None):
        room = self.get_object()

        maintenance_periods = (
            RoomMaintenancePeriod.objects
            .filter(room=room)
            .select_related("room", "created_by")
            .order_by("-start_date", "-created_at")
        )

        serializer = RoomMaintenancePeriodSerializer(
            maintenance_periods,
            many=True,
        )

        return Response(
            serializer.data,
            status=status.HTTP_200_OK,
        )

    # دریافت بازه‌های تعمیرات فعال و برنامه‌ریزی‌شده برای تقویم رزرو
    @action(
        detail=True,
        methods=["get"],
        url_path="maintenance-calendar",
        permission_classes=[IsStaffCanViewRooms],
    )
    def maintenance_calendar(self, request, pk=None):
        room = self.get_object()

        maintenance_periods = (
            RoomMaintenancePeriod.objects
            .filter(
                room=room,
                status__in=[
                    RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                    RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
                ],
            )
            .order_by("start_date", "expected_end_date")
            .values(
                "id",
                "maintenance_type",
                "status",
                "start_date",
                "expected_end_date",
            )
        )

        return Response(
            list(maintenance_periods),
            status=status.HTTP_200_OK,
        )

    # شروع تعمیر فوری یا ثبت تعمیر برنامه‌ریزی‌شده
    @action(
        detail=True,
        methods=["post"],
        url_path="start-maintenance",
        permission_classes=[IsManager],
    )
    @transaction.atomic
    def start_maintenance(self, request, pk=None):
        from reservations.models import Reservation

        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        serializer = StartRoomMaintenanceSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        maintenance_type = data["maintenance_type"]
        start_date = data["start_date"]
        expected_end_date = data["expected_end_date"]
        reason = data["reason"]

        today = timezone.localdate()

        # اتاق باید در حال حاضر فعال باشد
        if not room.is_active:
            return Response(
                {"detail": "Room is already inactive."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # جلوگیری از دوره‌های تعمیر هم‌پوشان
        overlapping_period = RoomMaintenancePeriod.objects.filter(
            room=room,
            status__in=[
                RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
            ],
            start_date__lte=expected_end_date,
            expected_end_date__gte=start_date,
        ).exists()

        if overlapping_period:
            return Response(
                {
                    "detail": (
                        "An active or planned maintenance period "
                        "already overlaps these dates."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # پیدا کردن رزروهای متداخل
        conflicting_reservations = Reservation.objects.filter(
            room=room,
            status__in=[
                Reservation.Status.PENDING,
                Reservation.Status.CONFIRMED,
                Reservation.Status.CHECKED_IN,
            ],
            check_in__lte=expected_end_date,
            check_out__gt=start_date,
        ).select_related("guest").order_by("check_in")

        conflicts = []

        for reservation in conflicting_reservations:
            guest = reservation.guest

            guest_name = (
                getattr(guest, "full_name", None)
                or " ".join(
                    filter(
                        None,
                        [
                            getattr(guest, "first_name", ""),
                            getattr(guest, "last_name", ""),
                        ],
                    )
                )
                or str(guest)
            )

            conflicts.append(
                {
                    "reservation_id": reservation.pk,
                    "guest": guest_name,
                    "check_in": reservation.check_in,
                    "check_out": reservation.check_out,
                    "status": reservation.status,
                }
            )

        # تعمیر فوری نباید در حضور مهمان check-in شده آغاز شود
        if maintenance_type == RoomMaintenancePeriod.MaintenanceType.UNPLANNED:
            active_reservation = Reservation.objects.filter(
                room=room,
                status=Reservation.Status.CHECKED_IN,
            ).exists()

            if active_reservation:
                return Response(
                    {
                        "detail": (
                            "Maintenance cannot start while a guest "
                            "has an active checked-in reservation."
                        ),
                        "conflicting_reservations": conflicts,
                    },
                    status=status.HTTP_400_BAD_REQUEST,
                )

            maintenance_period = RoomMaintenancePeriod.objects.create(
                room=room,
                maintenance_type=maintenance_type,
                status=RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
                start_date=today,
                expected_end_date=expected_end_date,
                actual_start_date=today,
                reason=reason,
                created_by=request.user,
            )

            # غیرفعال‌سازی اتاق و ابطال QR قبلی
            room.is_active = False
            room.save(update_fields=["is_active"])

        else:
            # تعمیر برنامه‌ریزی‌شده؛ اتاق تا روز شروع فعال می‌ماند
            maintenance_period = RoomMaintenancePeriod.objects.create(
                room=room,
                maintenance_type=maintenance_type,
                status=RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                start_date=start_date,
                expected_end_date=expected_end_date,
                actual_start_date=None,
                reason=reason,
                created_by=request.user,
            )

        # ساخت تیکت تعمیرات با اطلاعات فرم
        ticket = MaintenanceTicket(
            room=room,
            maintenance_period=maintenance_period,
            reported_by=request.user,
            assigned_to=data.get("assigned_to"),
            skill=data.get("skill"),
            title=data.get("title") or f"Room Maintenance - Room {room.number}",
            description=data["description"],
            priority=data.get("priority", MaintenanceTicket.Priority.MEDIUM),
            status=MaintenanceTicket.Status.OPEN,
        )

        # ثبت تیکت و رویداد ایجاد در تاریخچه هتل
        ticket.save(actor=request.user)

        # تعمیر فوری بلافاصله وارد مرحله اجرا می‌شود
        if maintenance_type == RoomMaintenancePeriod.MaintenanceType.UNPLANNED:
            ticket.status = MaintenanceTicket.Status.IN_PROGRESS
            ticket.save(actor=request.user)

        room = refresh_room_status(room)
        room.refresh_from_db()

        return Response(
            {
                "maintenance": RoomMaintenancePeriodSerializer(
                    maintenance_period
                ).data,
                "maintenance_ticket_id": ticket.pk,
                "conflicting_reservations": conflicts,
                "room": RoomSerializer(room).data,
            },
            status=status.HTTP_201_CREATED,
        )

    # اتمام تعمیرات اتاق و حل کردن تیکت مرتبط
    @action(
        detail=True,
        methods=["post"],
        url_path="finish-maintenance",
        permission_classes=[IsManager],
    )
    @transaction.atomic
    def finish_maintenance(self, request, pk=None):
        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        maintenance = (
            RoomMaintenancePeriod.objects.select_for_update()
            .filter(
                room=room,
                status=RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
            )
            .order_by("-start_date", "-created_at")
            .first()
        )

        if maintenance is None:
            return Response(
                {"detail": "No active maintenance period found for this room."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        today = timezone.localdate()

        if today < maintenance.actual_start_date:
            return Response(
                {"detail": "Maintenance cannot be finished before it starts."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # پیدا کردن تیکت مرتبط
        ticket = (
            MaintenanceTicket.objects.select_for_update()
            .filter(maintenance_period=maintenance)
            .first()
        )

        # اگر تیکت هنوز OPEN است، ابتدا آن را شروع می‌کنیم
        if ticket and ticket.status == MaintenanceTicket.Status.OPEN:
            ticket.status = MaintenanceTicket.Status.IN_PROGRESS
            ticket.save(actor=request.user)

        # تکمیل دوره تعمیرات
        maintenance.status = RoomMaintenancePeriod.MaintenanceStatus.COMPLETED
        maintenance.actual_end_date = today
        maintenance.save(update_fields=["status", "actual_end_date"])

        # حل کردن تیکت مرتبط
        if ticket and ticket.status == MaintenanceTicket.Status.IN_PROGRESS:
            ticket.status = MaintenanceTicket.Status.RESOLVED
            ticket.save(actor=request.user)

        # فعال‌سازی مجدد اتاق
        room.is_active = True
        room.save(update_fields=["is_active"])

        room = refresh_room_status(room)
        room.refresh_from_db()

        return Response(
            {
                "detail": "Maintenance completed successfully.",
                "maintenance": RoomMaintenancePeriodSerializer(
                    maintenance
                ).data,
                "maintenance_ticket_id": ticket.pk if ticket else None,
                "room": RoomSerializer(room).data,
            },
            status=status.HTTP_200_OK,
        )

    # تمدید تاریخ پایان تعمیر فعال
    @action(
        detail=True,
        methods=["post"],
        url_path="extend-maintenance",
        permission_classes=[IsManager],
    )
    @transaction.atomic
    def extend_maintenance(self, request, pk=None):
        from django.utils.dateparse import parse_date
        from reservations.models import Reservation

        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        maintenance = (
            RoomMaintenancePeriod.objects.select_for_update()
            .filter(
                room=room,
                status=RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
            )
            .order_by("-start_date", "-created_at")
            .first()
        )

        if maintenance is None:
            return Response(
                {"detail": "No active maintenance period found for this room."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        raw_date = request.data.get("expected_end_date")

        try:
            new_expected_end_date = (
                parse_date(raw_date) if isinstance(raw_date, str) else None
            )
        except ValueError:
            new_expected_end_date = None

        if new_expected_end_date is None:
            return Response(
                {"expected_end_date": "A valid date in YYYY-MM-DD format is required."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_expected_end_date <= maintenance.expected_end_date:
            return Response(
                {
                    "expected_end_date": (
                        "The new expected end date must be later "
                        "than the current expected end date."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if new_expected_end_date < maintenance.actual_start_date:
            return Response(
                {"expected_end_date": "The end date cannot be before maintenance starts."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        # بررسی رزروهای متداخل با بازه تعمیر پس از تمدید
        conflicting_reservations = Reservation.objects.filter(
            room=room,
            status__in=[
                Reservation.Status.PENDING,
                Reservation.Status.CONFIRMED,
                Reservation.Status.CHECKED_IN,
            ],
            check_in__lte=new_expected_end_date,
            check_out__gt=maintenance.actual_start_date,
        ).select_related("guest").order_by("check_in")

        conflicts = []

        for reservation in conflicting_reservations:
            guest = reservation.guest

            guest_name = (
                getattr(guest, "full_name", None)
                or " ".join(
                    filter(
                        None,
                        [
                            getattr(guest, "first_name", ""),
                            getattr(guest, "last_name", ""),
                        ],
                    )
                )
                or str(guest)
            )

            conflicts.append(
                {
                    "reservation_id": reservation.pk,
                    "guest": guest_name,
                    "check_in": reservation.check_in,
                    "check_out": reservation.check_out,
                    "status": reservation.status,
                }
            )

        maintenance.expected_end_date = new_expected_end_date
        maintenance.save(update_fields=["expected_end_date"])

        # اتاق همچنان غیرفعال می‌ماند و QR قبلی معتبر نمی‌شود
        room = refresh_room_status(room)
        room.refresh_from_db()

        return Response(
            {
                "detail": "Maintenance period extended successfully.",
                "maintenance": RoomMaintenancePeriodSerializer(
                    maintenance
                ).data,
                "conflicting_reservations": conflicts,
                "room": RoomSerializer(room).data,
            },
            status=status.HTTP_200_OK,
        )

    # لغو تعمیر برنامه‌ریزی‌شده قبل از شروع
    @action(
        detail=True,
        methods=["post"],
        url_path="cancel-maintenance",
        permission_classes=[IsManager],
    )
    @transaction.atomic
    def cancel_maintenance(self, request, pk=None):
        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        maintenance = (
            RoomMaintenancePeriod.objects.select_for_update()
            .filter(
                room=room,
                status=RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
            )
            .order_by("-start_date", "-created_at")
            .first()
        )

        if maintenance is None:
            return Response(
                {
                    "detail": (
                        "No planned maintenance period found "
                        "for this room."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # لغو تعمیر فقط پیش از تاریخ شروع مجاز است
        if timezone.localdate() >= maintenance.start_date:
            return Response(
                {
                    "detail": (
                        "Maintenance can only be cancelled "
                        "before its start date."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        # لغو دوره تعمیرات
        maintenance.status = (
            RoomMaintenancePeriod.MaintenanceStatus.CANCELLED
        )
        maintenance.cancelled_at = timezone.now()
        maintenance.save(
            update_fields=["status", "cancelled_at"]
        )

        # بستن تیکت مرتبط
        ticket = (
            MaintenanceTicket.objects.select_for_update()
            .filter(maintenance_period=maintenance)
            .first()
        )

        if ticket and ticket.status == MaintenanceTicket.Status.OPEN:
            ticket.status = MaintenanceTicket.Status.CLOSED
            ticket.save(actor=request.user)

        room = refresh_room_status(room)
        room.refresh_from_db()

        return Response(
            {
                "detail": "Planned maintenance cancelled successfully.",
                "maintenance": RoomMaintenancePeriodSerializer(
                    maintenance
                ).data,
                "maintenance_ticket_id": ticket.pk if ticket else None,
                "room": RoomSerializer(room).data,
            },
            status=status.HTTP_200_OK,
        )

    # غیرفعال‌سازی اتاق توسط مدیر (endpoint قدیمی)
    @action(
        detail=True,
        methods=["post"],
        url_path="deactivate",
        permission_classes=[IsManager],
    )
    @transaction.atomic
    def deactivate(self, request, pk=None):
        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        from reservations.models import Reservation

        active_reservation = Reservation.objects.filter(
            room=room,
            status=Reservation.Status.CHECKED_IN,
        ).exists()

        if active_reservation:
            return Response(
                {
                    "detail": (
                        "A room with an active checked-in "
                        "reservation cannot be deactivated."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if not room.is_active:
            return Response(
                {"detail": "Room is already inactive."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        room.is_active = False
        room.save(update_fields=["is_active"])

        return Response(
            RoomSerializer(room).data,
            status=status.HTTP_200_OK,
        )

    # فعال‌سازی مجدد اتاق توسط مدیر (endpoint قدیمی)
    @action(
        detail=True,
        methods=["post"],
        url_path="activate",
        permission_classes=[IsManager],
    )
    @transaction.atomic
    def activate(self, request, pk=None):
        room = self.get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        if room.is_active:
            return Response(
                {"detail": "Room is already active."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        room.is_active = True
        room.save(update_fields=["is_active"])

        return Response(
            RoomSerializer(room).data,
            status=status.HTTP_200_OK,
        )


class PublicRoomViewSet(mixins.RetrieveModelMixin, viewsets.GenericViewSet):
    queryset = Room.objects.all().order_by("number")
    serializer_class = PublicRoomSerializer
    permission_classes = []

    @transaction.atomic
    def get_object(self):
        room = super().get_object()
        room = Room.objects.select_for_update().get(pk=room.pk)

        if not room.is_active:
            raise PermissionDenied(
                "This room is inactive."
            )

        token = self.request.query_params.get("token")

        if not validate_room_qr_token(room, token):
            raise PermissionDenied("Invalid or expired room QR code.")

        return room
