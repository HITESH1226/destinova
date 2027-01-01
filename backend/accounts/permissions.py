from rest_framework.permissions import BasePermission


class IsActiveMember(BasePermission):
    message = 'Your account is suspended or inactive.'

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and not user.is_suspended)


class IsAdminRole(BasePermission):
    message = 'Administrator privileges are required.'

    def has_permission(self, request, view):
        user = request.user
        return bool(user and user.is_authenticated and user.is_active and not user.is_suspended and user.is_admin_role)
