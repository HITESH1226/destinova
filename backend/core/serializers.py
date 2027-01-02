"""Serializers for membership plans, coupons, subscriptions, payments, and success stories."""
from rest_framework import serializers
from .models import Coupon, MembershipPlan, Payment, Subscription, SuccessStory


class MembershipPlanSerializer(serializers.ModelSerializer):
    """Formats a membership plan for API responses and Admin editing."""

    class Meta:
        model = MembershipPlan
        fields = [
            'id', 'name', 'slug', 'price_inr', 'duration_days',
            'contact_unlocks', 'max_daily_interests', 'features',
            'is_featured', 'is_active', 'created_at',
        ]


class CouponSerializer(serializers.ModelSerializer):
    """Validates and formats promo codes (discount allowed: 1% to 90%)."""

    class Meta:
        model = Coupon
        fields = [
            'id', 'code', 'description', 'discount_percent',
            'max_uses', 'used_count', 'valid_until', 'is_active', 'created_at',
        ]
        read_only_fields = ['id', 'used_count', 'created_at']

    def validate_discount_percent(self, value):
        if value < 1 or value > 90:
            raise serializers.ValidationError('Discount must be between 1% and 90%.')
        return value


class SubscriptionSerializer(serializers.ModelSerializer):
    """Formats a user's active or past membership subscription."""

    plan_name = serializers.CharField(source='plan.name', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)

    class Meta:
        model = Subscription
        fields = [
            'id', 'user', 'user_email', 'plan', 'plan_name', 'amount_paid',
            'status', 'contact_unlocks_remaining', 'payment_ref',
            'starts_at', 'ends_at', 'created_at',
        ]


class PaymentSerializer(serializers.ModelSerializer):
    """Formats a payment order and tax invoice / receipt."""

    plan_name = serializers.CharField(source='plan.name', read_only=True)
    plan_duration_days = serializers.IntegerField(source='plan.duration_days', read_only=True)
    user_email = serializers.CharField(source='user.email', read_only=True)
    user_name = serializers.SerializerMethodField()
    coupon_code = serializers.CharField(source='coupon.code', read_only=True, default='')

    class Meta:
        model = Payment
        fields = [
            'id', 'order_id', 'transaction_id', 'invoice_number',
            'user', 'user_email', 'user_name',
            'plan', 'plan_name', 'plan_duration_days',
            'coupon_code', 'base_amount', 'discount_amount', 'tax_amount', 'total_amount',
            'payment_method', 'payment_account_masked', 'status', 'failure_reason',
            'created_at', 'paid_at', 'refunded_at',
        ]

    def get_user_name(self, obj):
        prof = getattr(obj.user, 'profile', None)
        return prof.full_name if prof else obj.user.username


class SuccessStorySerializer(serializers.ModelSerializer):
    """Formats a couple success story with an optional uploaded photo."""

    photo_url = serializers.SerializerMethodField()

    class Meta:
        model = SuccessStory
        fields = [
            'id', 'couple_name', 'city', 'marriage_date', 'quote',
            'story', 'photo', 'photo_url', 'is_published', 'created_at',
        ]
        extra_kwargs = {'photo': {'write_only': True, 'required': False}}

    def get_photo_url(self, obj):
        if not obj.photo:
            return None
        request = self.context.get('request')
        return request.build_absolute_uri(obj.photo.url) if request else obj.photo.url
