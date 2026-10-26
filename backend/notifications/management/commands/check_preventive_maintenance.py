
from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils import timezone

from assets.models import PreventiveMaintenancePlan
from notifications.models import Notification
from users.models import User


class Command(BaseCommand):
    help = "Create notifications for due preventive maintenance plans."

    @transaction.atomic
    def handle(self, *args, **options):
        today = timezone.localdate()
        created_count = 0

        plans = (
            PreventiveMaintenancePlan.objects
            .select_for_update()
            .select_related("asset")
            .filter(
                is_active=True,
                next_due_date__lte=today,
            )
        )

        for plan in plans:
            due_date = plan.next_due_date

            title = (
                f"Preventive Maintenance Due: "
                f"{plan.asset.code}"
            )
            message = (
                f"Preventive maintenance plan '{plan.title}' "
                f"for asset {plan.asset.code} - "
                f"{plan.asset.name} was due on {due_date}."
            )

            if (
                plan.assigned_to
                and plan.assigned_to.is_active
                and plan.assigned_to.role == User.Role.MAINTENANCE
            ):
                recipients = [plan.assigned_to]
            else:
                recipients = list(
                    User.objects.filter(
                        role=User.Role.MAINTENANCE,
                        is_active=True,
                    ).order_by("id")
                )

            for recipient in recipients:
                notification_exists = Notification.objects.filter(
                    recipient=recipient,
                    notification_type=(
                        Notification.NotificationType.MAINTENANCE
                    ),
                    title=title,
                    message=message,
                ).exists()

                if notification_exists:
                    continue

                Notification.objects.create(
                    recipient=recipient,
                    title=title,
                    message=message,
                    notification_type=(
                        Notification.NotificationType.MAINTENANCE
                    ),
                )
                created_count += 1

            if plan.last_generated_due_date != due_date:
                plan.last_generated_due_date = due_date
                plan.save(
                    update_fields=[
                        "last_generated_due_date",
                        "updated_at",
                    ]
                )

        self.stdout.write(
            self.style.SUCCESS(
                f"Preventive maintenance check completed. "
                f"Created {created_count} notification(s)."
            )
        )
