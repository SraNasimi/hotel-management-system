
from django.db import transaction
from django.db.models import Q

from rooms.models import Room, RoomMaintenancePeriod


@transaction.atomic
def refresh_room_status(room):
    """
    محاسبه مجدد وضعیت اتاق بر اساس تعمیرات، نظافت و رزرو فعال.

    اولویت:
    1. تعمیر فعال یا Asset در حال تعمیر
    2. نظافت فعال
    3. رزرو CHECKED_IN
    4. اتاق آزاد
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

    # تیکت‌های فعال:
    # تیکت IN_PROGRESS همیشه فعال است.
    # تیکت OPEN قدیمی که به دوره تعمیرات متصل نیست نیز فعال است.
    # تیکت OPEN مربوط به تعمیر Planned اتاق را غیرفعال نمی‌کند.
    active_maintenance_ticket = MaintenanceTicket.objects.filter(
        room=room,
    ).filter(
        Q(status=MaintenanceTicket.Status.IN_PROGRESS)
        | Q(
            status=MaintenanceTicket.Status.OPEN,
            maintenance_period__isnull=True,
        )
    ).exists()

    # بررسی Asset در حال تعمیر
    assets_under_maintenance = Asset.objects.filter(
        room=room,
        status=Asset.Status.UNDER_MAINTENANCE,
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
