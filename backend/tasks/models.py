
from django.db import models, transaction
from django.utils import timezone

from users.models import User, MaintenanceSkill
from assets.models import Asset
from hotel_timeline.utils import create_timeline_event

class Task(models.Model):

    class Priority(models.TextChoices):
        LOW = "LOW", "Low"
        MEDIUM = "MEDIUM", "Medium"
        HIGH = "HIGH", "High"
        URGENT = "URGENT", "Urgent"

    class Status(models.TextChoices):
        PENDING = "PENDING", "Pending"
        IN_PROGRESS = "IN_PROGRESS", "In Progress"
        COMPLETED = "COMPLETED", "Completed"
        CANCELLED = "CANCELLED", "Cancelled"

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)

    review = models.ForeignKey(
        "reviews.Review",
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="tasks",
    )

    asset = models.ForeignKey(
        Asset,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="general_tasks",
    )

    skill = models.ForeignKey(
        MaintenanceSkill,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="general_tasks",
    )

    assigned_to = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        blank=True,
        related_name="assigned_tasks",
    )

    created_by = models.ForeignKey(
        User,
        on_delete=models.SET_NULL,
        null=True,
        related_name="created_tasks",
    )

    priority = models.CharField(
        max_length=20,
        choices=Priority.choices,
        default=Priority.MEDIUM,
    )

    status = models.CharField(
        max_length=20,
        choices=Status.choices,
        default=Status.PENDING,
    )

    due_date = models.DateTimeField(
        null=True,
        blank=True,
    )

    completed_at = models.DateTimeField(
        null=True,
        blank=True,
    )

    created_at = models.DateTimeField(auto_now_add=True)

    def __str__(self):
        return self.title

    @transaction.atomic
    def complete_task(self, actor=None):
        task = Task.objects.select_for_update().get(pk=self.pk)

        # جلوگیری از ثبت دوباره رویداد برای وظیفه تکمیل‌شده
        if task.status == self.Status.COMPLETED:
            return task

        task.status = self.Status.COMPLETED
        task.completed_at = timezone.now()
        task.save(update_fields=["status", "completed_at"])

        create_timeline_event(
            title="Task Completed",
            description=f"Task '{task.title}' was completed.",
            event_type="TASK",
            actor=actor,
        )

        return task