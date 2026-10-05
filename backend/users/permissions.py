from rest_framework.permissions import BasePermission


class IsManager(BasePermission):
    """
    فقط Manager
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role == "MANAGER"
        )


class IsManagerOrReception(BasePermission):
    """
    Manager یا Reception
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ["MANAGER", "RECEPTION"]
        )


class IsManagerOrHousekeeping(BasePermission):
    """
    Manager یا Housekeeping
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ["MANAGER", "HOUSEKEEPING"]
        )


class IsManagerOrMaintenance(BasePermission):
    """
    Manager یا Maintenance
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ["MANAGER", "MAINTENANCE"]
        )


class IsManagerOrInventory(BasePermission):
    """
    Manager یا Inventory
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in ["MANAGER", "INVENTORY"]
        )


class IsManagerOrAssignedEmployee(BasePermission):
    """
    Manager یا کارمندی که Task به او assigned شده است.
    """

    def has_permission(self, request, view):
        return (
            request.user
            and request.user.is_authenticated
            and request.user.role in [
                "MANAGER",
                "RECEPTION",
                "HOUSEKEEPING",
                "MAINTENANCE",
                "INVENTORY",
            ]
        )

    def has_object_permission(self, request, view, obj):
        return (
            request.user.role == "MANAGER"
            or obj.assigned_to_id == request.user.id
        )