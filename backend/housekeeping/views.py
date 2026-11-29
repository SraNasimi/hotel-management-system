
from django.db import transaction
from django.db.models import Q

from rest_framework import viewsets, status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied
from rest_framework.pagination import PageNumberPagination
from rest_framework.response import Response

from .models import HousekeepingTask, HousekeepingChecklistItem
from .serializers import (
    HousekeepingTaskSerializer,
    HousekeepingChecklistItemSerializer,
)

from users.permissions import IsManagerOrHousekeeping
from hotel_timeline.utils import create_timeline_event


class HousekeepingTaskViewSet(viewsets.ModelViewSet):
    queryset = HousekeepingTask.objects.all().order_by(
        "-created_at",
        "-id"
    )
    serializer_class = HousekeepingTaskSerializer
    permission_classes = [IsManagerOrHousekeeping]

    def get_queryset(self):
        queryset = super().get_queryset()

        if self.request.user.role == "HOUSEKEEPING":
            queryset = queryset.filter(
                Q(assigned_to=self.request.user)
                | Q(assigned_to__isnull=True)
            )

        return queryset

    # جلوگیری از ویرایش وظایف تکمیل‌شده توسط همه کاربران
    def update(self, request, *args, **kwargs):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can edit housekeeping tasks."
            )

        task = self.get_object()

        if task.status == HousekeepingTask.Status.COMPLETED:
            raise PermissionDenied(
                "Completed housekeeping tasks cannot be edited."
            )

        return super().update(request, *args, **kwargs)

    # جلوگیری از ویرایش جزئی وظایف تکمیل‌شده توسط همه کاربران
    def partial_update(self, request, *args, **kwargs):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can edit housekeeping tasks."
            )

        task = self.get_object()

        if task.status == HousekeepingTask.Status.COMPLETED:
            raise PermissionDenied(
                "Completed housekeeping tasks cannot be edited."
            )

        return super().partial_update(request, *args, **kwargs)

    # ایجاد وظیفه نظافت و ثبت رویدادهای مربوط به آن
    @transaction.atomic
    def perform_create(self, serializer):
        if self.request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can create housekeeping tasks."
            )

        task = serializer.save()

        # ثبت رویداد ایجاد وظیفه در تاریخچه هتل
        create_timeline_event(
            title="Housekeeping Created",
            description=(
                f"Housekeeping task for Room {task.room.number} "
                f"was created."
            ),
            event_type="HOUSEKEEPING",
            room_number=task.room.number,
            actor=self.request.user,
        )

        # ثبت رویداد تخصیص وظیفه در صورت مشخص بودن مسئول
        if task.assigned_to:
            create_timeline_event(
                title="Housekeeping Assigned",
                description=(
                    f"Housekeeping task for Room {task.room.number} "
                    f"was assigned to {task.assigned_to.username}."
                ),
                event_type="HOUSEKEEPING",
                room_number=task.room.number,
                actor=self.request.user,
            )

    # ثبت تغییر مسئول وظیفه و به‌روزرسانی وضعیت اتاق‌ها
    @transaction.atomic
    def perform_update(self, serializer):
        old_room = serializer.instance.room
        old_assigned_to = serializer.instance.assigned_to

        task = serializer.save()

        new_room = task.room
        new_assigned_to = task.assigned_to

        # به‌روزرسانی وضعیت اتاق قبلی در صورت تغییر اتاق
        from rooms.services import refresh_room_status

        if old_room.pk != new_room.pk:
            refresh_room_status(old_room)

        # به‌روزرسانی وضعیت اتاق جدید
        refresh_room_status(new_room)

        # اطلاع‌رسانی در صورت تغییر مسئول وظیفه
        if old_assigned_to != new_assigned_to and new_assigned_to:
            from notifications.models import Notification
            from notifications.services import notify_user

            notify_user(
                title="New Housekeeping Task",
                message=f"Room {task.room.number} needs cleaning.",
                notification_type=Notification.NotificationType.HOUSEKEEPING,
                user=new_assigned_to,
            )

            create_timeline_event(
                title="Housekeeping Assigned",
                description=(
                    f"Housekeeping task for Room {task.room.number} "
                    f"was assigned to {new_assigned_to.username}."
                ),
                event_type="HOUSEKEEPING",
                room_number=task.room.number,
                actor=self.request.user,
            )

    # شروع وظیفه نظافت
    @transaction.atomic
    @action(detail=True, methods=["post"], url_path="start")
    def start(self, request, pk=None):
        task = self.get_object()

        # قفل کردن وظیفه برای جلوگیری از شروع هم‌زمان
        task = HousekeepingTask.objects.select_for_update().get(
            pk=task.pk
        )

        if task.status != HousekeepingTask.Status.PENDING:
            return Response(
                {"detail": "Only pending tasks can be started."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (
            request.user.role == "HOUSEKEEPING"
            and task.assigned_to
            and task.assigned_to != request.user
        ):
            raise PermissionDenied(
                "You can only start tasks assigned to you."
            )

        # اختصاص خودکار وظیفه بدون مسئول به نیروی شروع‌کننده
        if (
            request.user.role == "HOUSEKEEPING"
            and task.assigned_to is None
        ):
            task.assigned_to = request.user

        task.status = HousekeepingTask.Status.IN_PROGRESS
        task.save(
            actor=request.user,
            update_fields=["status", "assigned_to"],
        )

        # به‌روزرسانی وضعیت اتاق پس از شروع وظیفه نظافت
        from rooms.services import refresh_room_status
        refresh_room_status(task.room)

        return Response(
            HousekeepingTaskSerializer(task).data,
            status=status.HTTP_200_OK,
        )
    
    # تکمیل وظیفه نظافت
    @transaction.atomic
    @action(detail=True, methods=["post"], url_path="complete")
    def complete(self, request, pk=None):
        task = self.get_object()

        # قفل کردن وظیفه برای جلوگیری از تکمیل هم‌زمان
        task = HousekeepingTask.objects.select_for_update().get(
            pk=task.pk
        )

        if task.status != HousekeepingTask.Status.IN_PROGRESS:
            return Response(
                {
                    "detail": (
                        "Only in-progress tasks can be completed."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        if (
            request.user.role == "HOUSEKEEPING"
            and task.assigned_to != request.user
        ):
            raise PermissionDenied(
                "You can only complete tasks assigned to you."
            )

        # تمام آیتم‌های چک‌لیست باید تکمیل شده باشند
        if task.checklist_items.filter(is_completed=False).exists():
            return Response(
                {
                    "detail": (
                        "All housekeeping checklist items "
                        "must be completed first."
                    )
                },
                status=status.HTTP_400_BAD_REQUEST,
            )

        task.complete_task(actor=request.user)

        return Response(
            HousekeepingTaskSerializer(task).data,
            status=status.HTTP_200_OK,
        )
    
    # فقط مدیر می‌تواند به چک‌لیست وظیفه آیتم اضافه کند
    @transaction.atomic
    @action(
        detail=True,
        methods=["post"],
        url_path="checklist"
    )
    def add_checklist_item(self, request, pk=None):
        if request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can add checklist items."
            )

        task = self.get_object()

        # قفل کردن وظیفه برای جلوگیری از تداخل با تکمیل آن
        task = HousekeepingTask.objects.select_for_update().get(
            pk=task.pk
        )

        # جلوگیری از افزودن آیتم به وظیفه تکمیل‌شده
        if task.status == HousekeepingTask.Status.COMPLETED:
            raise PermissionDenied(
                "Checklist items of completed tasks cannot be changed."
            )

        serializer = HousekeepingChecklistItemSerializer(
            data=request.data
        )
        serializer.is_valid(raise_exception=True)
        serializer.save(task=task)

        return Response(
            HousekeepingTaskSerializer(task).data,
            status=status.HTTP_201_CREATED,
        )
    
    # تکمیل آیتم چک‌لیست توسط مدیر یا نیروی نظافت
    @transaction.atomic
    @action(
        detail=True,
        methods=["post"],
        url_path="checklist/(?P<item_id>[^/.]+)/complete"
    )
    def complete_checklist_item(
        self,
        request,
        pk=None,
        item_id=None,
    ):
        task = self.get_object()

        # قفل کردن وظیفه برای جلوگیری از تداخل با تکمیل آن
        task = HousekeepingTask.objects.select_for_update().get(
            pk=task.pk
        )

        # فقط مدیر و نیروی نظافت اجازه تکمیل آیتم را دارند
        if request.user.role not in ["MANAGER", "HOUSEKEEPING"]:
            raise PermissionDenied(
                "You are not allowed to complete checklist items."
            )

        # نیروی نظافت فقط می‌تواند چک‌لیست وظایف خودش را تکمیل کند
        if (
            request.user.role == "HOUSEKEEPING"
            and task.assigned_to_id != request.user.id
        ):
            raise PermissionDenied(
                "You can only complete checklist items "
                "for tasks assigned to you."
            )

        # جلوگیری از تغییر وظایف تکمیل‌شده
        if task.status == HousekeepingTask.Status.COMPLETED:
            raise PermissionDenied(
                "Checklist items of completed tasks cannot be changed."
            )

        try:
            item = task.checklist_items.get(pk=item_id)
        except HousekeepingChecklistItem.DoesNotExist:
            return Response(
                {"detail": "Checklist item not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        # جلوگیری از تکمیل مجدد یک آیتم
        if item.is_completed:
            return Response(
                {"detail": "This checklist item is already completed."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        item.mark_completed(request.user)

        return Response(
            HousekeepingChecklistItemSerializer(item).data,
            status=status.HTTP_200_OK,
        )

    @transaction.atomic
    @action(
        detail=True,
        methods=["post"],
        url_path="checklist/(?P<item_id>[^/.]+)/uncomplete"
    )
    def uncomplete_checklist_item(self, request, pk=None, item_id=None):
        task = self.get_object()
        task = HousekeepingTask.objects.select_for_update().get(pk=task.pk)

        if request.user.role not in ["MANAGER", "HOUSEKEEPING"]:
            raise PermissionDenied(
                "You do not have permission to update checklist items."
            )

        if (
            request.user.role == "HOUSEKEEPING"
            and task.assigned_to_id != request.user.id
        ):
            raise PermissionDenied(
                "You can only update checklist items in your assigned tasks."
            )

        if task.status == HousekeepingTask.Status.COMPLETED:
            raise PermissionDenied(
                "Completed tasks cannot be modified."
            )

        try:
            item = task.checklist_items.get(pk=item_id)
        except HousekeepingChecklistItem.DoesNotExist:
            return Response(
                {"detail": "Checklist item not found."},
                status=status.HTTP_404_NOT_FOUND,
            )

        if not item.is_completed:
            return Response(
                {"detail": "This checklist item is already incomplete."},
                status=status.HTTP_400_BAD_REQUEST,
            )

        item.is_completed = False
        item.completed_at = None
        item.completed_by = None
        item.save(
            update_fields=[
                "is_completed",
                "completed_at",
                "completed_by",
            ]
        )

        return Response(
            HousekeepingChecklistItemSerializer(item).data,
            status=status.HTTP_200_OK,
        )

    # حذف وظیفه نظافت توسط مدیر و به‌روزرسانی وضعیت اتاق
    @transaction.atomic
    def perform_destroy(self, instance):
        if self.request.user.role != "MANAGER":
            raise PermissionDenied(
                "Only managers can delete housekeeping tasks."
            )

        if instance.status == HousekeepingTask.Status.COMPLETED:
            raise PermissionDenied(
                "Completed housekeeping tasks cannot be deleted."
            )

        room = instance.room

        instance.delete()

        # محاسبه مجدد وضعیت اتاق پس از حذف وظیفه نظافت
        from rooms.services import refresh_room_status
        refresh_room_status(room)