"""JSON formatters (serializers) for interests, chat messages, notifications, and reports."""
from rest_framework import serializers
from profiles.serializers import PublicProfileCardSerializer
from .models import Interest, Message, Notification, Report


class InterestSerializer(serializers.ModelSerializer):
    """Formats an interest along with compact profile cards for sender and receiver."""

    sender_profile = serializers.SerializerMethodField()
    receiver_profile = serializers.SerializerMethodField()

    class Meta:
        model = Interest
        fields = [
            'id', 'sender', 'receiver', 'message', 'status',
            'created_at', 'updated_at', 'sender_profile', 'receiver_profile',
        ]

    def get_sender_profile(self, obj):
        profile = getattr(obj.sender, 'profile', None)
        if not profile:
            return None
        return PublicProfileCardSerializer(profile, context=self.context).data

    def get_receiver_profile(self, obj):
        profile = getattr(obj.receiver, 'profile', None)
        if not profile:
            return None
        return PublicProfileCardSerializer(profile, context=self.context).data


class MessageSerializer(serializers.ModelSerializer):
    """Formats a single chat message with the sender's display name."""

    sender_name = serializers.SerializerMethodField()

    class Meta:
        model = Message
        fields = ['id', 'conversation', 'sender', 'sender_name', 'body', 'is_read', 'created_at']
        read_only_fields = ['id', 'conversation', 'sender', 'sender_name', 'is_read', 'created_at']

    def get_sender_name(self, obj):
        profile = getattr(obj.sender, 'profile', None)
        return profile.full_name if profile else obj.sender.username


class NotificationSerializer(serializers.ModelSerializer):
    """Formats an in-app notification row."""

    class Meta:
        model = Notification
        fields = ['id', 'category', 'title', 'body', 'link', 'is_read', 'created_at']


class ReportCreateSerializer(serializers.ModelSerializer):
    """Validates a new safety report filed by a member."""

    class Meta:
        model = Report
        fields = ['reported_user', 'reason', 'description']
