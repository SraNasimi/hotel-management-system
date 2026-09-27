from django.core.management.base import BaseCommand

from food_expiry.utils import create_expiry_notifications


class Command(BaseCommand):
    help = "Check food items for upcoming expiration dates."

    def handle(self, *args, **options):
        create_expiry_notifications()

        self.stdout.write(
            self.style.SUCCESS(
                "Food expiry notifications checked successfully."
            )
        )