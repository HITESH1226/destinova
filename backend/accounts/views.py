"""API views for user registration, login, logout, and account settings."""
import re
from django.utils import timezone
from rest_framework import status
from rest_framework.authtoken.models import Token
from rest_framework.permissions import AllowAny, IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .permissions import IsActiveMember
from .serializers import (
    ChangePasswordSerializer,
    LoginSerializer,
    RegisterSerializer,
    UserSummarySerializer,
)


class RegisterView(APIView):
    """POST /api/auth/register/ - Create a new member account and return a login token."""

    permission_classes = [AllowAny]  # Public endpoint (no login needed)

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)  # Returns 400 if any rule fails
        user = serializer.save()

        # Record login time and issue an auth token so the user is signed in immediately
        user.last_active_at = timezone.now()
        user.save(update_fields=['last_active_at'])
        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                'token': token.key,
                'user': UserSummarySerializer(user, context={'request': request}).data,
                'message': 'Registration successful. Your profile has been submitted for admin review.',
            },
            status=status.HTTP_201_CREATED,
        )


class LoginView(APIView):
    """POST /api/auth/login/ - Check email/username + password and return a token."""

    permission_classes = [AllowAny]  # Public endpoint

    def post(self, request):
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.validated_data['user']

        user.last_active_at = timezone.now()
        user.save(update_fields=['last_active_at'])
        token, _ = Token.objects.get_or_create(user=user)
        return Response(
            {
                'token': token.key,
                'user': UserSummarySerializer(user, context={'request': request}).data,
            }
        )


class LogoutView(APIView):
    """POST /api/auth/logout/ - Delete the user's token to sign them out."""

    permission_classes = [IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response({'message': 'Signed out successfully.'})


class MeView(APIView):
    """GET/PATCH /api/auth/me/ - Fetch or update the logged-in user's basic account info."""

    permission_classes = [IsActiveMember]

    def get(self, request):
        request.user.last_active_at = timezone.now()
        request.user.save(update_fields=['last_active_at'])
        return Response(UserSummarySerializer(request.user, context={'request': request}).data)

    def patch(self, request):
        allowed = {}

        # Phone must be strictly 10 numeric digits
        if 'phone' in request.data:
            phone = str(request.data['phone']).strip()
            if not re.fullmatch(r'\d{10}', phone):
                return Response(
                    {'phone': ['Phone number must be exactly 10 digits (numbers only).']},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            allowed['phone'] = phone

        if 'profile_created_by' in request.data:
            val = request.data['profile_created_by']
            if val in {'self', 'parent', 'sibling', 'friend', 'relative'}:
                allowed['profile_created_by'] = val

        for key, value in allowed.items():
            setattr(request.user, key, value)
        if allowed:
            request.user.save(update_fields=list(allowed.keys()))

        return Response(UserSummarySerializer(request.user, context={'request': request}).data)


class ChangePasswordView(APIView):
    """POST /api/auth/change-password/ - Update password and rotate login token."""

    permission_classes = [IsActiveMember]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)

        # Save hashed password and issue a fresh token (invalidates old sessions)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password'])
        Token.objects.filter(user=request.user).delete()
        new_token = Token.objects.create(user=request.user)
        return Response({'message': 'Password updated successfully.', 'token': new_token.key})


class DeactivateAccountView(APIView):
    """POST /api/auth/deactivate/ - Disable account after confirming current password."""

    permission_classes = [IsActiveMember]

    def post(self, request):
        password = request.data.get('password', '')
        if not request.user.check_password(password):
            return Response(
                {'detail': 'Please confirm with your current password.'},
                status=status.HTTP_400_BAD_REQUEST,
            )

        request.user.is_active = False
        request.user.save(update_fields=['is_active'])
        Token.objects.filter(user=request.user).delete()
        return Response({'message': 'Your account has been deactivated.'})
