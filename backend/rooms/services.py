
from django.db import transaction
from django.db.models import Q

from rooms.models import Room, RoomMaintenancePeriod


@transaction.atomic
def refresh_room_status(room):
    """
    محاسبه مجدد وضعیت اتاق بر اساس تعمیرات، نظافت و رزرو فعال.

    اولویت:
    1. تعمیر فعال اتاق یا دارایی حیاتی
    2. نظافت فعال
    3. رزرو CHECKED_IN
    4. اتاق آزاد

    خرابی دارایی غیرحیاتی باعث غیرقابل رزرو شدن اتاق نمی‌شود،
    اما تیکت تعمیراتی آن همچنان در سیستم ثبت و پیگیری می‌شود.
    """

    from assets.models import Asset
    from housekeeping.models import HousekeepingTask
    from maintenance.models import MaintenanceTicket
    from reservations.models import Reservation

    # قفل اتاق برای جلوگیری از تغییر هم‌زمان وضعیت
    room = Room.objects.select_for_update().get(pk=room.pk)

    # بررسی دوره تعمیرات در حال اجرا
    active_maintenance_period = RoomMaintenancePeriod.objects.filter(
        room=room,
        status=RoomMaintenancePeriod.MaintenanceStatus.IN_PROGRESS,
    ).exists()

    # تیکت‌های فعال مستقل اتاق و تیکت‌های دارایی‌های حیاتی
    active_maintenance_ticket = MaintenanceTicket.objects.filter(
        room=room,
    ).filter(
        Q(status=MaintenanceTicket.Status.IN_PROGRESS)
        | Q(
            status=MaintenanceTicket.Status.OPEN,
            maintenance_period__isnull=True,
        )
    ).filter(
        Q(asset__isnull=True)
        | Q(asset__is_room_critical=True)
    ).exists()

    # فقط دارایی‌های حیاتی در حال تعمیر، وضعیت اتاق را تغییر می‌دهند
    assets_under_maintenance = Asset.objects.filter(
        room=room,
        status=Asset.Status.UNDER_MAINTENANCE,
        is_room_critical=True,
    ).exists()

    # بررسی تسک نظافت فعال
    active_housekeeping = HousekeepingTask.objects.filter(
        room=room,
        status__in=[
            HousekeepingTask.Status.PENDING,
            HousekeepingTask.Status.IN_PROGRESS,
        ],
    ).exists()

    # بررسی اقامت فعال مهمان
    active_reservation = Reservation.objects.filter(
        room=room,
        status=Reservation.Status.CHECKED_IN,
    ).exists()

    # تعیین وضعیت بر اساس اولویت
    if (
        active_maintenance_period
        or active_maintenance_ticket
        or assets_under_maintenance
    ):
        new_status = Room.RoomStatus.MAINTENANCE

    elif active_housekeeping:
        new_status = Room.RoomStatus.CLEANING

    elif active_reservation:
        new_status = Room.RoomStatus.OCCUPIED

    else:
        new_status = Room.RoomStatus.AVAILABLE

    # ذخیره فقط در صورت تغییر وضعیت
    if room.status != new_status:
        room.status = new_status
        room.save(update_fields=["status"])

    return room
