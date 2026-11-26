from datetime import timedelta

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
from food_expiry.models import FoodItem
from guest_requests.models import GuestRequest
from expenses.models import Expense
from notifications.models import Notification
from hotel_timeline.models import TimelineEvent


class DashboardView(APIView):
    permission_classes = [IsAuthenticated]

    def get(self, request):
        today = timezone.localdate()
        role = request.user.role
        is_manager = role == "MANAGER"

        # =========================================================
        # DATE RANGE
        # =========================================================

        try:
            from_param = request.query_params.get("from")
            to_param = request.query_params.get("to")

            from_date = (
                timezone.datetime.strptime(
                    from_param, "%Y-%m-%d"
                ).date()
                if from_param
                else today.replace(day=1)
            )

            to_date = (
                timezone.datetime.strptime(
                    to_param, "%Y-%m-%d"
                ).date()
                if to_param
                else today
            )

        except ValueError:
            return Response(
                {
                    "detail": (
                        "Invalid date format. "
                        "Use YYYY-MM-DD."
                    )
                },
                status=400,
            )

        if from_date > to_date:
            return Response(
                {
                    "detail": (
                        "From date must be before "
                        "or equal to the To date."
                    )
                },
                status=400,
            )

        # =========================================================
        # CURRENT HOTEL STATUS
        # =========================================================

        rooms = Room.objects.all()

        room_status = {
            "total": rooms.count(),
            "available": rooms.filter(
                status=Room.RoomStatus.AVAILABLE
            ).count(),
            "occupied": rooms.filter(
                status=Room.RoomStatus.OCCUPIED
            ).count(),
            "cleaning": rooms.filter(
                status=Room.RoomStatus.CLEANING
            ).count(),
            "maintenance": rooms.filter(
                status=Room.RoomStatus.MAINTENANCE
            ).count(),
        }

        today_status = {
            "check_ins": Reservation.objects.filter(
                check_in=today,
                status=Reservation.Status.CHECKED_IN,
            ).count(),
            "check_outs": Reservation.objects.filter(
                check_out=today,
                status=Reservation.Status.CHECKED_IN,
            ).count(),
            "new_reservations": Reservation.objects.filter(
                created_at__date=today
            ).count(),
        }

        # =========================================================
        # NOTIFICATIONS
        # =========================================================

        unread_notifications = Notification.objects.filter(
            recipient=request.user,
            is_read=False,
        ).count()

        # =========================================================
        # ROLE-SPECIFIC DASHBOARD DATA
        # =========================================================

        if role == "HOUSEKEEPING":
            housekeeping_tasks = HousekeepingTask.objects.filter(
                assigned_to=request.user
            )
            housekeeping_requests = GuestRequest.objects.filter(
                request_type__in=[
                    GuestRequest.RequestType.CLEANING,
                    GuestRequest.RequestType.SUPPLIES,
                ]
            )

            data = {
                "role": role,
                "hotel_status": {
                    "rooms": room_status,
                },
                "my_tasks": {
                    "total": housekeeping_tasks.count(),
                    "pending": housekeeping_tasks.filter(
                        status=HousekeepingTask.Status.PENDING
                    ).count(),
                    "in_progress": housekeeping_tasks.filter(
                        status=HousekeepingTask.Status.IN_PROGRESS
                    ).count(),
                    "completed": housekeeping_tasks.filter(
                        status=HousekeepingTask.Status.COMPLETED
                    ).count(),
                },
                "guest_requests": {
                    "pending": housekeeping_requests.filter(
                        status=GuestRequest.Status.PENDING
                    ).count(),
                    "in_progress": housekeeping_requests.filter(
                        status=GuestRequest.Status.IN_PROGRESS
                    ).count(),
                },
                "needs_attention": {
                    "housekeeping_pending": housekeeping_tasks.filter(
                        status=HousekeepingTask.Status.PENDING
                    ).count(),
                    "guest_requests": housekeeping_requests.filter(
                        status=GuestRequest.Status.PENDING
                    ).count(),
                    "unread_notifications": unread_notifications,
                },
            }

            return Response(data)

        if role == "MAINTENANCE":
            my_tickets = MaintenanceTicket.objects.filter(
                assigned_to=request.user
            )

            active_tickets = my_tickets.filter(
                status__in=[
                    MaintenanceTicket.Status.OPEN,
                    MaintenanceTicket.Status.IN_PROGRESS,
                ]
            )

            maintenance_requests = GuestRequest.objects.filter(
                request_type=GuestRequest.RequestType.MAINTENANCE
            )

            data = {
                "role": role,
                "hotel_status": {
                    "rooms": room_status,
                },
                "my_maintenance": {
                    "total": my_tickets.count(),
                    "open": my_tickets.filter(
                        status=MaintenanceTicket.Status.OPEN
                    ).count(),
                    "in_progress": my_tickets.filter(
                        status=MaintenanceTicket.Status.IN_PROGRESS
                    ).count(),
                    "urgent": active_tickets.filter(
                        priority=MaintenanceTicket.Priority.URGENT
                    ).count(),
                },
                "guest_requests": {
                    "pending": maintenance_requests.filter(
                        status=GuestRequest.Status.PENDING
                    ).count(),
                    "in_progress": maintenance_requests.filter(
                        status=GuestRequest.Status.IN_PROGRESS
                    ).count(),
                },
                "needs_attention": {
                    "maintenance_open": my_tickets.filter(
                        status=MaintenanceTicket.Status.OPEN
                    ).count(),
                    "maintenance_urgent": active_tickets.filter(
                        priority=MaintenanceTicket.Priority.URGENT
                    ).count(),
                    "unread_notifications": unread_notifications,
                },
            }

            return Response(data)

        if role == "INVENTORY":
            inventory_items = InventoryItem.objects.all()
            general_low_stock_count = sum(
                1
                for item in inventory_items
                if item.is_low_stock()
            )

            food_low_stock_count = sum(
                1
                for item in FoodItem.objects.prefetch_related("stocks")
                if item.is_low_stock()
            )

            low_stock_count = (
                general_low_stock_count + food_low_stock_count
            )

            data = {
                "role": role,
                "inventory": {
                    "total_items": inventory_items.count(),
                    "low_stock": low_stock_count,
                },
                "needs_attention": {
                    "low_stock": low_stock_count,
                    "unread_notifications": unread_notifications,
                },
            }

            return Response(data)

        # =========================================================
        # MANAGER AND RECEPTION DASHBOARD
        # =========================================================

        if role in ["MANAGER", "RECEPTION"]:
            upcoming_reservations = (
                Reservation.objects.filter(
                    check_in__gt=today,
                    status__in=[
                        Reservation.Status.PENDING,
                        Reservation.Status.CONFIRMED,
                    ],
                )
                .select_related("guest", "room")
                .order_by("check_in")[:5]
            )

            guest_requests = GuestRequest.objects.filter(
                status=GuestRequest.Status.PENDING
            ).count()

            recent_timeline = (
                TimelineEvent.objects
                .order_by("-created_at")[:10]
            )

            data = {
                "role": role,
                "hotel_status": {
                    "rooms": room_status,
                    "today": today_status,
                },
                "needs_attention": {
                    "guest_requests": guest_requests,
                    "unread_notifications": unread_notifications,
                },
                "upcoming_reservations": [
                    {
                        "id": reservation.id,
                        "guest": str(reservation.guest),
                        "room": reservation.room.number,
                        "check_in": reservation.check_in,
                        "check_out": reservation.check_out,
                        "status": reservation.status,
                        "number_of_guests": (
                            reservation.number_of_guests
                        ),
                        "total_amount": (
                            reservation.total_amount
                            if is_manager
                            else None
                        ),
                    }
                    for reservation in upcoming_reservations
                ],
                "recent_activity": list(
                    recent_timeline.values(
                        "id",
                        "title",
                        "description",
                        "event_type",
                        "room_number",
                        "created_at",
                    )
                ),
            }

            # Reception does not receive financial analysis.
            if not is_manager:
                return Response(data)

        # =========================================================
        # MANAGER-ONLY ANALYSIS
        # =========================================================

        reservations = Reservation.objects.filter(
            check_in__gte=from_date,
            check_in__lte=to_date,
        )

        active_reservations = reservations.exclude(
            status=Reservation.Status.CANCELLED
        )

        reservation_revenue = (
            active_reservations.aggregate(
                total=Sum("total_amount")
            )["total"]
            or 0
        )

        expenses = Expense.objects.filter(
            expense_date__gte=from_date,
            expense_date__lte=to_date,
        )

        total_expenses = (
            expenses.aggregate(
                total=Sum("amount")
            )["total"]
            or 0
        )

        net_revenue = reservation_revenue - total_expenses# =========================================================
        # STAY ANALYSIS
        # =========================================================

        total_nights = 0
        guest_nights = 0

        for reservation in active_reservations:
            nights = (
                reservation.check_out - reservation.check_in
            ).days

            if nights > 0:
                total_nights += nights
                guest_nights += (
                    nights * reservation.number_of_guests
                )

        reservation_count = active_reservations.count()

        average_stay = (
            round(total_nights / reservation_count, 2)
            if reservation_count
            else 0
        )

        # =========================================================
        # OCCUPANCY
        # =========================================================

        total_rooms = Room.objects.count()
        period_days = (to_date - from_date).days + 1

        available_room_nights = total_rooms * period_days
        occupied_room_nights = 0

        for reservation in active_reservations:
            stay_start = max(
                reservation.check_in,
                from_date,
            )

            stay_end = min(
                reservation.check_out,
                to_date,
            )

            nights = (stay_end - stay_start).days

            if nights > 0:
                occupied_room_nights += nights

        occupancy_rate = (
            round(
                occupied_room_nights
                / available_room_nights
                * 100,
                2,
            )
            if available_room_nights
            else 0
        )

        # =========================================================
        # ROOM PERFORMANCE
        # =========================================================

        room_performance = []

        for room in Room.objects.all().order_by("number"):
            room_reservations = active_reservations.filter(
                room=room
            )

            revenue = (
                room_reservations.aggregate(
                    total=Sum("total_amount")
                )["total"]
                or 0
            )

            room_performance.append(
                {
                    "room": room.number,
                    "reservations": room_reservations.count(),
                    "revenue": revenue,
                }
            )

        room_performance.sort(
            key=lambda item: item["revenue"],
            reverse=True,
        )

        # =========================================================
        # EXPENSES BY CATEGORY
        # =========================================================

        expenses_by_category = []

        for category, label in Expense.Category.choices:
            total = (
                expenses.filter(category=category)
                .aggregate(total=Sum("amount"))["total"]
                or 0
            )

            expenses_by_category.append(
                {
                    "category": category,
                    "label": label,
                    "total": total,
                }
            )

        # =========================================================
        # DAILY TRENDS
        # =========================================================

        daily_trends = []
        current_date = from_date

        while current_date <= to_date:
            day_reservations = reservations.filter(
                check_in=current_date
            )

            day_expenses = expenses.filter(
                expense_date=current_date
            )

            revenue = (
                day_reservations.exclude(
                    status=Reservation.Status.CANCELLED
                )
                .aggregate(total=Sum("total_amount"))["total"]
                or 0
            )
            expense_total = (
                day_expenses.aggregate(
                    total=Sum("amount")
                )["total"]
                or 0
            )

            daily_trends.append(
                {
                    "date": current_date,
                    "revenue": revenue,
                    "expenses": expense_total,
                    "reservations": day_reservations.count(),
                }
            )

            current_date += timedelta(days=1)

        # =========================================================
        # MANAGER RESPONSE
        # =========================================================

        general_low_stock_count = sum(
            1
            for item in InventoryItem.objects.all()
            if item.is_low_stock()
        )

        food_low_stock_count = sum(
            1
            for item in FoodItem.objects.prefetch_related("stocks")
            if item.is_low_stock()
        )

        low_stock_count = (
            general_low_stock_count + food_low_stock_count
        )

        data = {
            "role": role,
            "hotel_status": {
                "rooms": room_status,
                "today": today_status,
            },
            "needs_attention": {
                "housekeeping_pending": (
                    HousekeepingTask.objects.filter(
                        status=HousekeepingTask.Status.PENDING
                    ).count()
                ),
                "maintenance_open": (
                    MaintenanceTicket.objects.filter(
                        status=MaintenanceTicket.Status.OPEN
                    ).count()
                ),
                "maintenance_urgent": (
                    MaintenanceTicket.objects.filter(
                        priority=MaintenanceTicket.Priority.URGENT,
                        status__in=[
                            MaintenanceTicket.Status.OPEN,
                            MaintenanceTicket.Status.IN_PROGRESS,
                        ],
                    ).count()
                ),
                "low_stock": low_stock_count,
                "guest_requests": GuestRequest.objects.filter(
                    status=GuestRequest.Status.PENDING
                ).count(),
                "unread_notifications": unread_notifications,
            },
            "upcoming_reservations": [
                {
                    "id": reservation.id,
                    "guest": str(reservation.guest),
                    "room": reservation.room.number,
                    "check_in": reservation.check_in,
                    "check_out": reservation.check_out,
                    "status": reservation.status,
                    "number_of_guests": (
                        reservation.number_of_guests
                    ),
                    "total_amount": reservation.total_amount,
                }
                for reservation in (
                    Reservation.objects.filter(
                        check_in__gt=today,
                        status__in=[
                            Reservation.Status.PENDING,
                            Reservation.Status.CONFIRMED,
                        ],
                    )
                    .select_related("guest", "room")
                    .order_by("check_in")[:5]
                )
            ],
            "recent_activity": list(
                TimelineEvent.objects.order_by(
                    "-created_at"
                )[:10].values(
                    "id",
                    "title",
                    "description",
                    "event_type",
                    "room_number",
                    "created_at",
                )
            ),
            "analysis": {
                "period": {
                    "from": from_date,
                    "to": to_date,
                },
                "financial": {
                    "reservation_revenue": reservation_revenue,
                    "expenses": total_expenses,
                    "net_revenue": net_revenue,},
                "reservations": {
                    "total": active_reservations.count(),
                    "completed": reservations.filter(
                        status=Reservation.Status.CHECKED_OUT
                    ).count(),
                    "cancelled": reservations.filter(
                        status=Reservation.Status.CANCELLED
                    ).count(),
                    "confirmed": reservations.filter(
                        status=Reservation.Status.CONFIRMED
                    ).count(),
                    "checked_in": reservations.filter(
                        status=Reservation.Status.CHECKED_IN
                    ).count(),
                },
                "stay": {
                    "total_nights": total_nights,
                    "guest_nights": guest_nights,
                    "average_stay": average_stay,
                },
                "occupancy": {
                    "total_rooms": total_rooms,
                    "occupied_room_nights": occupied_room_nights,
                    "available_room_nights": available_room_nights,
                    "occupancy_rate": occupancy_rate,
                },
                "expenses_by_category": expenses_by_category,
                "room_performance": room_performance,
                "daily_trends": daily_trends,
            },
        }

        return Response(data)