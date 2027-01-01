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
    permission_classes = [AllowAny]

    def post(self, request):
        serializer = RegisterSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = serializer.save()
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
    permission_classes = [AllowAny]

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
    permission_classes = [IsAuthenticated]

    def post(self, request):
        Token.objects.filter(user=request.user).delete()
        return Response({'message': 'Signed out successfully.'})


class MeView(APIView):
    permission_classes = [IsActiveMember]

    def get(self, request):
        request.user.last_active_at = timezone.now()
        request.user.save(update_fields=['last_active_at'])
        return Response(UserSummarySerializer(request.user, context={'request': request}).data)

    def patch(self, request):
        allowed = {}
        if 'phone' in request.data:
            import re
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
    permission_classes = [IsActiveMember]

    def post(self, request):
        serializer = ChangePasswordSerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        request.user.set_password(serializer.validated_data['new_password'])
        request.user.save(update_fields=['password'])
        Token.objects.filter(user=request.user).delete()
        new_token = Token.objects.create(user=request.user)
        return Response({'message': 'Password updated successfully.', 'token': new_token.key})


class DeactivateAccountView(APIView):
    permission_classes = [IsActiveMember]

    def post(self, request):
        password = request.data.get('password', '')
        if not request.user.check_password(password):
            return Response({'detail': 'Please confirm with your current password.'}, status=status.HTTP_400_BAD_REQUEST)
        request.user.is_active = False
        request.user.save(update_fields=['is_active'])
        Token.objects.filter(user=request.user).delete()
        return Response({'message': 'Your account has been deactivated.'})
