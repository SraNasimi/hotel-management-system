
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from reservations.models import Reservation
from rooms.models import Room, RoomMaintenancePeriod
from rooms.services import refresh_room_status
from notifications.models import Notification
from users.models import User
from maintenance.models import MaintenanceTicket


class Command(BaseCommand):
    help = "Start planned room maintenance periods when their start date is due."

    def handle(self, *args, **options):
        today = timezone.localdate()

        started_count = 0
        blocked_count = 0
        skipped_count = 0

        due_period_ids = list(
            RoomMaintenancePeriod.objects.filter(
                status=RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
                start_date__lte=today,
            )
            .order_by("room_id", "id")
            .values_list("id", flat=True)
        )

        for period_id in due_period_ids:
            result = self.process_period(period_id, today)

            if result == "started":
                started_count += 1
            elif result == "blocked":
                blocked_count += 1
            else:
                skipped_count += 1

        self.stdout.write(
            self.style.SUCCESS(
                "Scheduled room maintenance check completed. "
                f"Started: {started_count}, "
                f"Blocked: {blocked_count}, "
                f"Skipped: {skipped_count}."
            )
        )

    @transaction.atomic
    def process_period(self, period_id, today):
        # ابتدا شناسه اتاق را بدون قفل می‌خوانیم
        initial_period = (
            RoomMaintenancePeriod.objects
            .filter(pk=period_id)
            .values("room_id")
            .first()
        )

        if not initial_period:
            return "skipped"

        # ترتیب قفل‌گذاری: ابتدا اتاق و سپس دوره تعمیرات
        room = (
            Room.objects
            .select_for_update()
            .filter(pk=initial_period["room_id"])
            .first()
        )

        if not room:
            return "skipped"

        period = (
            RoomMaintenancePeriod.objects
            .select_for_update()
            .filter(
                pk=period_id,
                room=room,
                status=RoomMaintenancePeriod.MaintenanceStatus.PLANNED,
                maintenance_type=RoomMaintenancePeriod.MaintenanceType.PLANNED,
                start_date__lte=today,
            )
            .first()
        )

        if not period:
            return "skipped"

        # بررسی رزروهای متداخل با بازه تعمیرات
        conflicting_reservations = (
            Reservation.objects.filter(
                room=room,
                status__in=[
                    Reservation.Status.PENDING,
                    Reservation.Status.CONFIRMED,
                    Reservation.Status.CHECKED_IN,
                ],
                check_in__lte=period.expected_end_date,
                check_out__gt=period.start_date,
            )
            .select_related("guest")
            .order_by("check_in", "id")
        )

        conflicts = list(conflicting_reservations)

        if conflicts:
            conflict_details = []

            for reservation in conflicts:
                guest_name = str(reservation.guest)

                conflict_details.append(
                    f"Reservation #{reservation.id} - "
                    f"Guest: {guest_name} - "
                    f"{reservation.check_in} to {reservation.check_out} - "
                    f"Status: {reservation.status}"
                )

            title = (
                f"Room {room.number}: Scheduled Maintenance Blocked"
            )

            message = (
                f"Scheduled maintenance for room {room.number} "
                f"could not start because overlapping reservations "
                f"require manager review.\n"
                f"Maintenance period: {period.start_date} "
                f"to {period.expected_end_date}.\n"
                + "\n".join(conflict_details)
                + "\nThe room was not deactivated and no reservation "
                "was cancelled or transferred automatically."
            )

            managers = User.objects.filter(
                role=User.Role.MANAGER,
                is_active=True,
            )

            # جلوگیری از ایجاد اعلان تکراری برای همان دوره
            period_identifier = (
                f"Maintenance period: {period.start_date} "
                f"to {period.expected_end_date}."
            )

            for manager in managers:
                existing_notification = (
                    Notification.objects.filter(
                        recipient=manager,
                        notification_type=(
                            Notification.NotificationType.MAINTENANCE
                        ),
                        title=title,
                        message__contains=period_identifier,
                    )
                    .first()
                )

                if existing_notification:
                    if existing_notification.message != message:
                        existing_notification.message = message
                        existing_notification.save(
                            update_fields=["message"]
                        )
                else:
                    Notification.objects.create(
                        recipient=manager,
                        title=title,
                        message=message,
                        notification_type=(
                            Notification.NotificationType.MAINTENANCE
                        ),
                    )

            self.stdout.write(
                self.style.WARNING(
                    f"Maintenance period #{period.id} for room "
                    f"{room.number} was blocked by "
                    f"{len(conflicts)} reservation(s)."
                )
            )

            # دوره و تیکت همچنان در وضعیت PLANNED و OPEN باقی می‌مانند
            return "blocked"

        # شروع دوره تعمیرات
        period.status = RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS
        period.actual_start_date = today
        period.save(
            update_fields=[
                "status",
                "actual_start_date",
            ]
        )

        # غیرفعال‌سازی اتاق و ابطال QR قبلی
        room.is_active = False
        room.save(update_fields=["is_active"])

        # تغییر وضعیت تیکت مرتبط به در حال انجام
        ticket = (
            MaintenanceTicket.objects
            .select_for_update()
            .filter(maintenance_period=period)
            .first()
        )

        if ticket and ticket.status == MaintenanceTicket.Status.OPEN:
            ticket.status = MaintenanceTicket.Status.IN_PROGRESS
            ticket.save()

        # محاسبه مجدد وضعیت اتاق
        refresh_room_status(room)
        room.refresh_from_db()

        self.stdout.write(
            self.style.SUCCESS(
                f"Maintenance started for room {room.number} "
                f"(period #{period.id})."
            )
        )

        return "started"
