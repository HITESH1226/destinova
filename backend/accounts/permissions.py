"""Custom permission guards that control who can call each API."""
from rest_framework.permissions import BasePermission


class IsActiveMember(BasePermission):
    """Allow access only to logged-in users who are active and not suspended."""

    message = 'Your account is suspended or inactive.'

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and not user.is_suspended
        )


class IsAdminRole(BasePermission):
    """Allow access only to active, non-suspended Admin users."""

    message = 'Administrator privileges are required.'

    def has_permission(self, request, view):
        user = request.user
        return bool(
            user
            and user.is_authenticated
            and user.is_active
            and not user.is_suspended
            and user.is_admin_role
        )
