from rest_framework.permissions import BasePermission, SAFE_METHODS

class IsManager(BasePermission):
    def has_permission(self, request, view):
        return (
        request.user
        and request.user.is_authenticated
        and request.user.role == "MANAGER"
        )

class IsManagerOrReception(BasePermission):
    def has_permission(self, request, view):
        return (
        request.user
        and request.user.is_authenticated
        and request.user.role in ["MANAGER", "RECEPTION"]
        )

class IsManagerOrHousekeeping(BasePermission):
    def has_permission(self, request, view):
        return (
        request.user
        and request.user.is_authenticated
        and request.user.role in ["MANAGER", "HOUSEKEEPING"]
        )

class IsManagerOrMaintenance(BasePermission):
    def has_permission(self, request, view):
        return (
        request.user
        and request.user.is_authenticated
        and request.user.role in ["MANAGER", "MAINTENANCE"]
        )

class IsManagerOrInventory(BasePermission):
    def has_permission(self, request, view):
        return (
        request.user
        and request.user.is_authenticated
        and request.user.role in ["MANAGER", "INVENTORY"]
        )

class IsManagerOrAssignedEmployee(BasePermission):
    def has_permission(self, request, view):
        return (
        request.user
        and request.user.is_authenticated
        and request.user.role
        in [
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

class IsStaffCanViewRooms(BasePermission):
    """
    All hotel staff can view rooms.
    Only managers and reception staff can modify rooms.
    """

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        allowed_roles = [
            "MANAGER",
            "RECEPTION",
            "HOUSEKEEPING",
            "MAINTENANCE",
            "INVENTORY",
        ]

        if user.role not in allowed_roles:
            return False

        if request.method in SAFE_METHODS:
            return True

        return user.role in ["MANAGER", "RECEPTION"]


class IsStaffCanViewReviews(BasePermission):
    """
    All hotel staff can view reviews.
    Only managers and reception staff can perform review actions.
    """

    def has_permission(self, request, view):
        user = request.user

        if not user or not user.is_authenticated:
            return False

        allowed_roles = [
            "MANAGER",
            "RECEPTION",
            "HOUSEKEEPING",
            "MAINTENANCE",
            "INVENTORY",
        ]

        if user.role not in allowed_roles:
            return False

        if request.method in SAFE_METHODS:
            return True

        return user.role in ["MANAGER", "RECEPTION"]
