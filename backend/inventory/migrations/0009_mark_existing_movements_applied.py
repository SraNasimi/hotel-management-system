from django.db import migrations
from django.db.models import F


def mark_existing_movements_applied(apps, schema_editor):
    StockMovement = apps.get_model("inventory", "StockMovement")

    # حرکت‌های قدیمی قبلاً از مسیر عملیاتی ثبت شده‌اند؛
    # زمان ایجاد آن‌ها به‌عنوان زمان اعمال‌شدن ثبت می‌شود.
    StockMovement.objects.filter(
        applied_at__isnull=True,
    ).update(
        applied_at=F("created_at"),
    )


class Migration(migrations.Migration):

    dependencies = [
        ("inventory", "0008_stockmovement_applied_at"),
    ]

    operations = [
        migrations.RunPython(
            mark_existing_movements_applied,
            migrations.RunPython.noop,
        ),
    ]