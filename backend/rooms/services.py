from django.db import transaction

@transaction.atomic
def refresh_room_status(room):
    """
    Recalculate room status using active maintenance tickets,
    assets under maintenance, and active housekeeping tasks.
    """

    from assets.models import Asset
    from housekeeping.models import HousekeepingTask
    from maintenance.models import MaintenanceTicket
    from rooms.models import Room

    room = Room.objects.select_for_update().get(pk=room.pk)

    active_maintenance = MaintenanceTicket.objects.filter(
        room=room,
        status__in=[
            MaintenanceTicket.Status.OPEN,
            MaintenanceTicket.Status.IN_PROGRESS,
        ],
    ).exists()

    assets_under_maintenance = Asset.objects.filter(
        room=room,
        status=Asset.Status.UNDER_MAINTENANCE,
    ).exists()

    active_housekeeping = HousekeepingTask.objects.filter(
        room=room,
        status__in=[
            HousekeepingTask.Status.PENDING,
            HousekeepingTask.Status.IN_PROGRESS,
        ],
    ).exists()

    if active_maintenance or assets_under_maintenance:
        new_status = Room.RoomStatus.MAINTENANCE
    elif active_housekeeping:
        new_status = Room.RoomStatus.CLEANING
    elif room.status == Room.RoomStatus.OCCUPIED:
        new_status = Room.RoomStatus.OCCUPIED
    else:
        new_status = Room.RoomStatus.AVAILABLE

    if room.status != new_status:
        room.status = new_status
        room.save(update_fields=["status"])

    return room