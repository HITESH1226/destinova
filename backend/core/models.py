"""Database tables for Membership Plans, Promo Coupons, Subscriptions, Payments, and Success Stories."""
from django.conf import settings
from django.db import models


class MembershipPlan(models.Model):
    """A paid tier (Silver, Gold, Platinum) shown on the Membership page."""
    name = models.CharField(max_length=80)
    slug = models.SlugField(unique=True)
    price_inr = models.DecimalField(max_digits=9, decimal_places=2)
    duration_days = models.PositiveIntegerField(default=90)
    contact_unlocks = models.PositiveIntegerField(default=25)
    max_daily_interests = models.PositiveIntegerField(default=20)
    features = models.JSONField(default=list, blank=True)
    is_featured = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['price_inr']

    def __str__(self):
        return f"{self.name} (₹{self.price_inr})"


class Coupon(models.Model):
    """Optional promo code giving a percentage discount (e.g. WELCOME10 = 10% off)."""
    code = models.CharField(max_length=32, unique=True)
    description = models.CharField(max_length=160, blank=True)
    discount_percent = models.PositiveSmallIntegerField(default=10)
    max_uses = models.PositiveIntegerField(default=100)
    used_count = models.PositiveIntegerField(default=0)
    valid_until = models.DateField(null=True, blank=True)
    is_active = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def save(self, *args, **kwargs):
        self.code = self.code.strip().upper()
        super().save(*args, **kwargs)

    def __str__(self):
        return f"{self.code} ({self.discount_percent}% off)"


class Subscription(models.Model):
    """Active or past membership assigned to a user after payment is verified."""
    STATUS_CHOICES = [
        ('active', 'Active'),
        ('expired', 'Expired'),
        ('cancelled', 'Cancelled'),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='subscriptions')
    plan = models.ForeignKey(MembershipPlan, on_delete=models.PROTECT, related_name='subscriptions')
    amount_paid = models.DecimalField(max_digits=9, decimal_places=2)
    status = models.CharField(max_length=16, choices=STATUS_CHOICES, default='active')
    contact_unlocks_remaining = models.PositiveIntegerField(default=0)
    payment_ref = models.CharField(max_length=64, unique=True)
    starts_at = models.DateTimeField()
    ends_at = models.DateTimeField()
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.user.email} - {self.plan.name} ({self.status})"


class Payment(models.Model):
    """Every checkout order, UTR reference, invoice number, and payment status."""
    METHOD_CHOICES = [
        ('qr', 'Scan & Pay (UPI QR)'),
        ('upi', 'UPI'),
        ('card', 'Credit / Debit Card'),
        ('netbanking', 'Net Banking'),
        ('wallet', 'Wallet'),
    ]
    STATUS_CHOICES = [
        ('pending', 'Pending'),
        ('awaiting_verification', 'Awaiting Verification'),
        ('success', 'Paid'),
        ('failed', 'Failed'),
        ('refunded', 'Refunded'),
    ]

    user = models.ForeignKey(settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name='payments')
    plan = models.ForeignKey(MembershipPlan, on_delete=models.PROTECT, related_name='payments')
    subscription = models.OneToOneField(
        Subscription, null=True, blank=True, on_delete=models.SET_NULL, related_name='payment'
    )
    coupon = models.ForeignKey(Coupon, null=True, blank=True, on_delete=models.SET_NULL, related_name='payments')

    order_id = models.CharField(max_length=40, unique=True)
    transaction_id = models.CharField(max_length=64, blank=True)
    invoice_number = models.CharField(max_length=40, blank=True)

    base_amount = models.DecimalField(max_digits=9, decimal_places=2)
    discount_amount = models.DecimalField(max_digits=9, decimal_places=2, default=0)
    tax_amount = models.DecimalField(max_digits=9, decimal_places=2, default=0)
    total_amount = models.DecimalField(max_digits=9, decimal_places=2)

    payment_method = models.CharField(max_length=20, choices=METHOD_CHOICES, blank=True)
    payment_account_masked = models.CharField(max_length=80, blank=True)
    status = models.CharField(max_length=28, choices=STATUS_CHOICES, default='pending')
    failure_reason = models.CharField(max_length=200, blank=True)

    created_at = models.DateTimeField(auto_now_add=True)
    paid_at = models.DateTimeField(null=True, blank=True)
    refunded_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return f"{self.order_id} - {self.user.email} - ₹{self.total_amount} ({self.status})"


class SuccessStory(models.Model):
    """Married couple story displayed on the public landing page."""
    couple_name = models.CharField(max_length=120)
    city = models.CharField(max_length=80)
    marriage_date = models.DateField(null=True, blank=True)
    quote = models.CharField(max_length=220)
    story = models.TextField()
    photo = models.ImageField(upload_to='stories/', null=True, blank=True)
    is_published = models.BooleanField(default=True)
    created_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-created_at']

    def __str__(self):
        return self.couple_name
