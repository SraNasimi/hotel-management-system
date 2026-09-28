from django.db.models import Sum
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from rooms.models import Room
from reservations.models import Reservation
from housekeeping.models import HousekeepingTask
from maintenance.models import MaintenanceTicket
from inventory.models import InventoryItem
from guest_requests.models import GuestRequest
from expenses.models import Expense
from notifications.models import Notification
from hotel_timeline.models import TimelineEvent


class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()

        upcoming_reservations = (
            Reservation.objects
            .filter(
                check_in__gt=today,
                status__in=[
                    Reservation.Status.PENDING,
                    Reservation.Status.CONFIRMED,
                ],
            )
            .select_related("guest", "room")
            .order_by("check_in")[:5]
        )

        recent_timeline = (
            TimelineEvent.objects
            .order_by("-created_at")[:10]
        )

        data = {
            "rooms": {
                "total": Room.objects.count(),
                "available": Room.objects.filter(
                    status=Room.RoomStatus.AVAILABLE
                ).count(),
                "occupied": Room.objects.filter(
                    status=Room.RoomStatus.OCCUPIED
                ).count(),
                "cleaning": Room.objects.filter(
                    status=Room.RoomStatus.CLEANING
                ).count(),
                "maintenance": Room.objects.filter(
                    status=Room.RoomStatus.MAINTENANCE
                ).count(),
            },

            "reservations": {
                "today": Reservation.objects.filter(
                    check_in=today
                ).count(),
                "upcoming": Reservation.objects.filter(
                    check_in__gt=today
                ).count(),
            },

            "check_in_out": {
                "check_ins_today": Reservation.objects.filter(
                    check_in=today
                ).count(),
                "check_outs_today": Reservation.objects.filter(
                    check_out=today
                ).count(),
            },

            "today_activity": {
                "check_ins": Reservation.objects.filter(
                    check_in=today
                ).count(),
                "check_outs": Reservation.objects.filter(
                    check_out=today
                ).count(),
                "new_reservations": Reservation.objects.filter(
                    created_at__date=today
                ).count(),
            },

            "upcoming_reservations": [
                {
                    "id": reservation.id,
                    "guest": str(reservation.guest),
                    "room": reservation.room.number,
                    "check_in": reservation.check_in,
                    "check_out": reservation.check_out,
                    "status": reservation.status,
                    "number_of_guests": reservation.number_of_guests,
                    "total_amount": reservation.total_amount,
                }
                for reservation in upcoming_reservations
            ],

            "housekeeping": {
                "pending": HousekeepingTask.objects.filter(
                    status=HousekeepingTask.Status.PENDING
                ).count(),
                "in_progress": HousekeepingTask.objects.filter(
                    status=HousekeepingTask.Status.IN_PROGRESS
                ).count(),
            },

            "maintenance": {"open": MaintenanceTicket.objects.filter(
                    status=MaintenanceTicket.Status.OPEN
                ).count(),
                "in_progress": MaintenanceTicket.objects.filter(
                    status=MaintenanceTicket.Status.IN_PROGRESS
                ).count(),
                "urgent": MaintenanceTicket.objects.filter(
                    priority=MaintenanceTicket.Priority.URGENT,
                    status__in=[
                        MaintenanceTicket.Status.OPEN,
                        MaintenanceTicket.Status.IN_PROGRESS,
                    ],
                ).count(),
            },

            "inventory": {
                "low_stock": sum(
                    1 for item in InventoryItem.objects.all()
                    if item.is_low_stock()
                ),
            },

            "guest_requests": {
                "pending": GuestRequest.objects.filter(
                    status=GuestRequest.Status.PENDING
                ).count(),
            },

            "expenses": {
                "total": Expense.objects.aggregate(
                    total=Sum("amount")
                )["total"] or 0,
            },

            "notifications": {
                "unread": Notification.objects.filter(
                    recipient=request.user,
                    is_read=False
                ).count(),
            },

            "timeline": {
                "recent": list(
                    recent_timeline.values(
                        "id",
                        "title",
                        "description",
                        "event_type",
                        "room_number",
                        "created_at",
                    )
                ),
            },
        }

        return Response(data)