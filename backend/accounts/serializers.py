import re
from django.contrib.auth import authenticate
from rest_framework import serializers
from .models import User


class UserSummarySerializer(serializers.ModelSerializer):
    profile_code = serializers.CharField(source='profile.profile_code', read_only=True, default='')
    full_name = serializers.CharField(source='profile.full_name', read_only=True, default='')
    gender = serializers.CharField(source='profile.gender', read_only=True, default='')
    approval_status = serializers.CharField(source='profile.approval_status', read_only=True, default='pending')
    completeness_score = serializers.IntegerField(source='profile.completeness_score', read_only=True, default=0)
    is_admin = serializers.BooleanField(source='is_admin_role', read_only=True)
    avatar_url = serializers.SerializerMethodField()
    active_plan = serializers.SerializerMethodField()
    unread_notifications = serializers.SerializerMethodField()
    unread_messages = serializers.SerializerMethodField()

    class Meta:
        model = User
        fields = [
            'id', 'username', 'email', 'phone', 'role', 'is_admin',
            'profile_created_by', 'is_verified', 'is_suspended',
            'suspension_reason', 'date_joined', 'last_active_at',
            'profile_code', 'full_name', 'gender', 'approval_status',
            'completeness_score', 'avatar_url', 'active_plan',
            'unread_notifications', 'unread_messages',
        ]
        read_only_fields = [
            'id', 'username', 'role', 'is_admin', 'is_verified',
            'is_suspended', 'suspension_reason', 'date_joined', 'last_active_at',
        ]

    def get_avatar_url(self, obj):
        profile = getattr(obj, 'profile', None)
        if not profile:
            return None
        photo = profile.photos.filter(is_primary=True).first() or profile.photos.first()
        if not photo or not photo.image:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(photo.image.url) if request else photo.image.url

    def get_unread_notifications(self, obj):
        from matchmaking.models import Notification
        return Notification.objects.filter(user=obj, is_read=False).count()

    def get_unread_messages(self, obj):
        from django.db.models import Q
        from matchmaking.models import Conversation, Message
        conv_ids = Conversation.objects.filter(Q(user1=obj) | Q(user2=obj)).values_list('id', flat=True)
        return Message.objects.filter(conversation_id__in=conv_ids, is_read=False).exclude(sender=obj).count()

    def get_active_plan(self, obj):
        sub = getattr(obj, 'subscriptions', None)
        if sub is None:
            return None
        from django.utils import timezone
        active = obj.subscriptions.select_related('plan').filter(
            status='active', ends_at__gt=timezone.now()
        ).order_by('-ends_at').first()
        if not active:
            return None
        return {
            'id': active.plan.id,
            'name': active.plan.name,
            'ends_at': active.ends_at,
            'contact_unlocks_remaining': active.contact_unlocks_remaining,
        }


class RegisterSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(write_only=True, min_length=8)
    full_name = serializers.CharField(max_length=120)
    gender = serializers.ChoiceField(choices=['male', 'female', 'other'])
    date_of_birth = serializers.DateField(required=False, allow_null=True)
    phone = serializers.CharField(max_length=20, required=True, allow_blank=False)
    city = serializers.CharField(max_length=80, required=False, allow_blank=True, default='')
    religion = serializers.CharField(max_length=60, required=False, allow_blank=True, default='')
    profile_created_by = serializers.ChoiceField(
        choices=['self', 'parent', 'sibling', 'friend', 'relative'],
        default='self',
    )

    def validate_email(self, value):
        normalized = value.strip().lower()
        if User.objects.filter(email__iexact=normalized).exists():
            raise serializers.ValidationError('An account with this email already exists.')
        return normalized

    def validate_phone(self, value):
        phone = str(value).strip()
        if not re.fullmatch(r'\d{10}', phone):
            raise serializers.ValidationError('Phone number must be exactly 10 digits (numbers only).')
        return phone

    def create(self, validated_data):
        from profiles.models import PartnerPreference, Profile

        email = validated_data['email']
        base_username = re.sub(r'[^a-z0-9_]+', '', email.split('@')[0].lower()) or 'member'
        username = base_username
        counter = 1
        while User.objects.filter(username=username).exists():
            counter += 1
            username = f'{base_username}{counter}'

        user = User.objects.create_user(
            username=username,
            email=email,
            password=validated_data['password'],
            phone=validated_data.get('phone', ''),
            profile_created_by=validated_data.get('profile_created_by', 'self'),
            role='user',
        )

        gender = validated_data['gender']
        preferred_gender = 'female' if gender == 'male' else ('male' if gender == 'female' else 'any')

        Profile.objects.create(
            user=user,
            full_name=validated_data['full_name'].strip(),
            gender=gender,
            date_of_birth=validated_data.get('date_of_birth'),
            city=validated_data.get('city', '').strip(),
            religion=validated_data.get('religion', '').strip(),
            approval_status='pending',
        )
        PartnerPreference.objects.create(
            user=user,
            preferred_gender=preferred_gender,
        )
        return user


class LoginSerializer(serializers.Serializer):
    identifier = serializers.CharField()
    password = serializers.CharField(write_only=True)

    def validate(self, attrs):
        identifier = attrs['identifier'].strip()
        password = attrs['password']

        user_obj = User.objects.filter(email__iexact=identifier).first() or User.objects.filter(username__iexact=identifier).first()
        if not user_obj:
            raise serializers.ValidationError({'detail': 'Invalid email/username or password.'})

        user = authenticate(username=user_obj.username, password=password)
        if not user:
            raise serializers.ValidationError({'detail': 'Invalid email/username or password.'})
        if user.is_suspended:
            reason = f' Reason: {user.suspension_reason}' if user.suspension_reason else ''
            raise serializers.ValidationError({'detail': f'This account has been suspended.{reason}'})
        if not user.is_active:
            raise serializers.ValidationError({'detail': 'This account is inactive.'})

        attrs['user'] = user
        return attrs


class ChangePasswordSerializer(serializers.Serializer):
    current_password = serializers.CharField(write_only=True)
    new_password = serializers.CharField(write_only=True, min_length=8)

    def validate_current_password(self, value):
        user = self.context['request'].user
        if not user.check_password(value):
            raise serializers.ValidationError('Current password is incorrect.')
        return value
