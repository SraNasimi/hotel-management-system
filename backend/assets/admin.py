from django.contrib import admin
from .models import Asset, AssetHistory


@admin.register(Asset)
class AssetAdmin(admin.ModelAdmin):
    list_display = (
        "code",
        "name",
        "asset_type",
        "room",
        "status",
        "purchase_price",
    )

    list_filter = (
        "asset_type",
        "status",
        "room",
    )

    search_fields = (
        "code",
        "name",
        "location",
    )

    def save_model(self, request, obj, form, change):
        old_room = None
        old_status = None

        if change:
            old_asset = Asset.objects.get(pk=obj.pk)
            old_room = old_asset.room
            old_status = old_asset.status

        super().save_model(request, obj, form, change)

        if not change:
            AssetHistory.objects.create(
                asset=obj,
                action="CREATED",
                to_room=obj.room,
                description="Asset was created.",
                performed_by=request.user,
            )
            return

        if old_room != obj.room:
            AssetHistory.objects.create(
                asset=obj,
                action="MOVED",
                from_room=old_room,
                to_room=obj.room,
                description="Asset location was changed.",
                performed_by=request.user,
            )

        if old_status != obj.status:
            AssetHistory.objects.create(
                asset=obj,
                action="STATUS_CHANGED",
                description=(
                    f"Asset status changed from "
                    f"{old_status} to {obj.status}."
                ),
                performed_by=request.user,
            )


@admin.register(AssetHistory)
class AssetHistoryAdmin(admin.ModelAdmin):
    list_display = (
        "asset_code",
        "asset_name",
        "action",
        "from_room",
        "to_room",
        "performed_by",
        "created_at",
    )

    list_filter = (
        "action",
        "created_at",
    )

    search_fields = (
        "asset_code_snapshot",
        "asset_name_snapshot",
        "asset__code",
        "asset__name",
    )

    @admin.display(description="Asset Code", ordering="asset_code_snapshot")
    def asset_code(self, obj):
        return obj.asset_code_snapshot

    @admin.display(description="Asset Name", ordering="asset_name_snapshot")
    def asset_name(self, obj):
        return obj.asset_name_snapshot