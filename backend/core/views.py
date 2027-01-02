"""API views for public landing data, membership plans, coupons, and UPI payments."""
import re
import uuid
from datetime import date, timedelta
from decimal import Decimal
from urllib.parse import quote
from django.db import transaction
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.permissions import AllowAny
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsActiveMember
from matchmaking.models import Interest, Notification
from profiles.models import Profile
from .models import Coupon, MembershipPlan, Payment, Subscription, SuccessStory
from .serializers import (
    MembershipPlanSerializer,
    PaymentSerializer,
    SubscriptionSerializer,
    SuccessStorySerializer,
)

GST_RATE = Decimal('0.18')
PAYEE_UPI = '8766668704@fam'          # Account that receives all UPI payments
PAYEE_NAME = 'Suyash Sanjay Supekar'


# ---------------------------------------------------------------------------
# Payment & coupon helper functions
# ---------------------------------------------------------------------------

def _build_upi_link(amount, note):
    """Build a free standard NPCI upi://pay deep link that opens GPay/PhonePe/Paytm."""
    params = (
        f"pa={quote(PAYEE_UPI, safe='@')}"
        f"&pn={quote(PAYEE_NAME)}"
        f"&am={Decimal(amount).quantize(Decimal('0.01'))}"
        f"&cu=INR"
        f"&tn={quote(note)}"
    )
    return f"upi://pay?{params}"


def _calculate_pricing(plan, coupon=None):
    """GST-inclusive pricing so Silver ₹1.00 stays exactly ₹1.00 payable."""
    base = plan.price_inr.quantize(Decimal('0.01'))
    discount = Decimal('0.00')
    if coupon:
        discount = (base * Decimal(coupon.discount_percent) / Decimal('100')).quantize(Decimal('0.01'))
    total = max(Decimal('0.00'), base - discount).quantize(Decimal('0.01'))
    # Included 18% GST component: total - total / 1.18
    tax = (total - (total / (Decimal('1.00') + GST_RATE))).quantize(Decimal('0.01'))
    return base, discount, tax, total


def _resolve_valid_coupon(code):
    """Look up a promo code and check if it is active, not expired, and under its usage limit."""
    if not code:
        return None, None
    normalized = str(code).strip().upper()
    if not normalized:
        return None, None
    coupon = Coupon.objects.filter(code=normalized, is_active=True).first()
    if not coupon:
        return None, 'Invalid or inactive promo code.'
    if coupon.valid_until and coupon.valid_until < date.today():
        return None, 'This promo code has expired.'
    if coupon.used_count >= coupon.max_uses:
        return None, 'This promo code has reached its usage limit.'
    return coupon, None


class LandingView(APIView):
    """GET /api/public/landing/ - Public homepage stats, top 3 stories, and active plans."""
    permission_classes = [AllowAny]

    def get(self, request):
        active_profiles = Profile.objects.filter(
            approval_status='approved', is_hidden=False, user__is_active=True, user__role='user'
        )
        verified_count = active_profiles.filter(user__is_verified=True).count()
        matches_count = Interest.objects.filter(status='accepted').count()
        stories = SuccessStory.objects.filter(is_published=True)[:3]
        plans = MembershipPlan.objects.filter(is_active=True)

        return Response({
            'stats': {
                'active_profiles': active_profiles.count(),
                'verified_profiles': verified_count,
                'accepted_matches': matches_count,
                'success_stories': SuccessStory.objects.filter(is_published=True).count(),
            },
            'stories': SuccessStorySerializer(stories, many=True, context={'request': request}).data,
            'plans': MembershipPlanSerializer(plans, many=True).data,
        })


class PlanListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        plans = MembershipPlan.objects.filter(is_active=True)
        return Response(MembershipPlanSerializer(plans, many=True).data)


class StoryListView(APIView):
    permission_classes = [AllowAny]

    def get(self, request):
        stories = SuccessStory.objects.filter(is_published=True)
        return Response(SuccessStorySerializer(stories, many=True, context={'request': request}).data)


class ValidateCouponView(APIView):
    """POST /api/public/coupons/validate/ - Preview final price after applying a promo code."""
    permission_classes = [IsActiveMember]

    def post(self, request):
        plan = get_object_or_404(MembershipPlan, id=request.data.get('plan_id'), is_active=True)
        code = request.data.get('coupon_code', '')
        coupon, err = _resolve_valid_coupon(code)
        if err:
            return Response({'detail': err}, status=status.HTTP_400_BAD_REQUEST)
        base, discount, tax, total = _calculate_pricing(plan, coupon)
        return Response({
            'coupon_code': coupon.code if coupon else '',
            'description': coupon.description if coupon else '',
            'discount_percent': coupon.discount_percent if coupon else 0,
            'base_amount': str(base),
            'discount_amount': str(discount),
            'tax_amount': str(tax),
            'total_amount': str(total),
            'gst_inclusive': True,
            'payee_upi': PAYEE_UPI,
            'payee_name': PAYEE_NAME,
            'upi_deep_link': _build_upi_link(total, f'Destinova {plan.name}'),
        })


class InitiatePaymentView(APIView):
    """POST /api/public/payments/initiate/ - Step 1: create a pending order and UPI link."""
    permission_classes = [IsActiveMember]

    def post(self, request):
        plan = get_object_or_404(MembershipPlan, id=request.data.get('plan_id'), is_active=True)
        coupon, err = _resolve_valid_coupon(request.data.get('coupon_code', ''))
        if err:
            return Response({'detail': err}, status=status.HTTP_400_BAD_REQUEST)

        base, discount, tax, total = _calculate_pricing(plan, coupon)
        order_id = f"ORD-{timezone.now().strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
        payment = Payment.objects.create(
            user=request.user,
            plan=plan,
            coupon=coupon,
            order_id=order_id,
            base_amount=base,
            discount_amount=discount,
            tax_amount=tax,
            total_amount=total,
            status='pending',
        )
        data = PaymentSerializer(payment).data
        data['payee_upi'] = PAYEE_UPI
        data['payee_name'] = PAYEE_NAME
        data['upi_deep_link'] = _build_upi_link(total, f'Destinova {order_id}')
        return Response(data, status=status.HTTP_201_CREATED)


class ConfirmPaymentView(APIView):
    """POST /api/public/payments/confirm/ - Step 2: submit UTR (waits for Admin) or test payment."""
    permission_classes = [IsActiveMember]

    def post(self, request):
        order_id = str(request.data.get('order_id', '')).strip()
        method = str(request.data.get('payment_method', 'upi')).lower()
        simulate_failure = bool(request.data.get('simulate_failure', False))

        payment = get_object_or_404(
            Payment.objects.select_related('plan', 'coupon'),
            order_id=order_id,
            user=request.user,
        )
        if payment.status != 'pending':
            return Response({'detail': f'Payment order is already {payment.status}.'}, status=status.HTTP_400_BAD_REQUEST)

        if method == 'qr':
            utr = re.sub(r'\s+', '', str(request.data.get('utr_number', ''))).upper()
            if not re.match(r'^[A-Z0-9]{6,32}$', utr):
                return Response(
                    {'detail': 'Please enter a valid UPI / UTR reference number (6-32 letters/digits).'},
                    status=status.HTTP_400_BAD_REQUEST,
                )
            payment.payment_method = 'qr'
            payment.transaction_id = utr
            payment.payment_account_masked = f'UPI QR: {PAYEE_UPI} (UTR: {utr})'
            payment.status = 'awaiting_verification'
            payment.failure_reason = ''
            payment.save(update_fields=['payment_method', 'transaction_id', 'payment_account_masked', 'status', 'failure_reason'])
            Notification.objects.create(
                user=request.user,
                category='system',
                title=f'QR Payment Submitted · {payment.order_id}',
                body=f'Received UTR {utr} for {payment.plan.name} (₹{payment.total_amount}). Plan activates once verified by admin.',
                link='/membership',
            )
            return Response({
                'payment': PaymentSerializer(payment).data,
                'subscription': None,
                'message': 'Payment proof submitted! Your plan will activate once Admin verifies the UTR.',
            })
        elif method == 'upi':
            upi_id = str(request.data.get('upi_id', '')).strip()
            if not re.match(r'^[\w.\-]+@[\w.\-]+$', upi_id):
                return Response({'detail': 'Please enter a valid UPI ID (e.g. name@okaxis).'}, status=status.HTTP_400_BAD_REQUEST)
            masked = f'UPI: {upi_id}'
        elif method == 'card':
            card_last4 = re.sub(r'\D', '', str(request.data.get('card_last4', '')))[-4:]
            card_brand = str(request.data.get('card_brand', 'Card')).strip()[:24] or 'Card'
            if len(card_last4) != 4:
                return Response({'detail': 'Please provide a valid 16-digit card number.'}, status=status.HTTP_400_BAD_REQUEST)
            masked = f'{card_brand} •••• {card_last4}'
        elif method == 'netbanking':
            bank_name = str(request.data.get('bank_name', '')).strip()[:40]
            if not bank_name:
                return Response({'detail': 'Please select a bank for Net Banking.'}, status=status.HTTP_400_BAD_REQUEST)
            masked = f'{bank_name} NetBanking'
        elif method == 'wallet':
            wallet_name = str(request.data.get('wallet_name', 'Paytm / PhonePe')).strip()[:40]
            masked = f'Wallet: {wallet_name}'
        else:
            return Response({'detail': 'Invalid payment method.'}, status=status.HTTP_400_BAD_REQUEST)

        if simulate_failure:
            payment.payment_method = method
            payment.payment_account_masked = masked
            payment.status = 'failed'
            payment.failure_reason = 'Simulated gateway decline (sandbox test).'
            payment.save(update_fields=['payment_method', 'payment_account_masked', 'status', 'failure_reason'])
            return Response(
                {'detail': payment.failure_reason, 'payment': PaymentSerializer(payment).data},
                status=status.HTTP_402_PAYMENT_REQUIRED,
            )

        now = timezone.now()
        with transaction.atomic():
            txn_id = f"TXN-{uuid.uuid4().hex[:10].upper()}"
            invoice_no = f"INV-{now.year}-{payment.id:05d}"

            Subscription.objects.filter(user=request.user, status='active').update(status='expired')
            sub = Subscription.objects.create(
                user=request.user,
                plan=payment.plan,
                amount_paid=payment.total_amount,
                status='active',
                contact_unlocks_remaining=payment.plan.contact_unlocks,
                payment_ref=txn_id,
                starts_at=now,
                ends_at=now + timedelta(days=payment.plan.duration_days),
            )
            payment.subscription = sub
            payment.transaction_id = txn_id
            payment.invoice_number = invoice_no
            payment.payment_method = method
            payment.payment_account_masked = masked
            payment.status = 'success'
            payment.paid_at = now
            payment.save()

            if payment.coupon_id:
                coupon = payment.coupon
                coupon.used_count += 1
                coupon.save(update_fields=['used_count'])

            Notification.objects.create(
                user=request.user,
                category='system',
                title=f'Payment Successful · {payment.plan.name} Active',
                body=f'Paid ₹{payment.total_amount} (Invoice {invoice_no}). Valid until {sub.ends_at.strftime("%d %b %Y")}.',
                link='/membership',
            )

        return Response({
            'payment': PaymentSerializer(payment).data,
            'subscription': SubscriptionSerializer(sub).data,
        })


class MyPaymentsView(APIView):
    permission_classes = [IsActiveMember]

    def get(self, request):
        payments = Payment.objects.select_related('plan', 'coupon', 'user__profile').filter(user=request.user)
        return Response(PaymentSerializer(payments, many=True).data)


class PaymentReceiptView(APIView):
    permission_classes = [IsActiveMember]

    def get(self, request, order_id):
        payment = get_object_or_404(
            Payment.objects.select_related('plan', 'coupon', 'user__profile', 'subscription'),
            order_id=order_id,
        )
        if payment.user_id != request.user.id and not request.user.is_admin_role:
            return Response({'detail': 'Not authorized to view this receipt.'}, status=status.HTTP_403_FORBIDDEN)
        return Response(PaymentSerializer(payment).data)


class SubscribePlanView(APIView):
    """Direct one-step subscribe endpoint (creates Subscription + Payment records)."""
    permission_classes = [IsActiveMember]

    def post(self, request):
        plan = get_object_or_404(MembershipPlan, id=request.data.get('plan_id'), is_active=True)
        now = timezone.now()
        base, discount, tax, total = _calculate_pricing(plan)
        with transaction.atomic():
            Subscription.objects.filter(user=request.user, status='active').update(status='expired')
            txn_id = f"TXN-{uuid.uuid4().hex[:10].upper()}"
            order_id = f"ORD-{now.strftime('%Y%m%d')}-{uuid.uuid4().hex[:6].upper()}"
            sub = Subscription.objects.create(
                user=request.user,
                plan=plan,
                amount_paid=total,
                status='active',
                contact_unlocks_remaining=plan.contact_unlocks,
                payment_ref=txn_id,
                starts_at=now,
                ends_at=now + timedelta(days=plan.duration_days),
            )
            payment = Payment.objects.create(
                user=request.user,
                plan=plan,
                subscription=sub,
                order_id=order_id,
                transaction_id=txn_id,
                base_amount=base,
                discount_amount=discount,
                tax_amount=tax,
                total_amount=total,
                payment_method='upi',
                payment_account_masked='UPI: sandbox@destinova',
                status='success',
                paid_at=now,
            )
            payment.invoice_number = f"INV-{now.year}-{payment.id:05d}"
            payment.save(update_fields=['invoice_number'])
            Notification.objects.create(
                user=request.user,
                category='system',
                title=f'{plan.name} Plan Activated',
                body=f'Your membership is active until {sub.ends_at.strftime("%d %b %Y")} with {plan.contact_unlocks} contact unlocks.',
                link='/membership',
            )
        return Response(SubscriptionSerializer(sub).data, status=status.HTTP_201_CREATED)


class MySubscriptionsView(APIView):
    permission_classes = [IsActiveMember]

    def get(self, request):
        subs = Subscription.objects.select_related('plan').filter(user=request.user)
        return Response(SubscriptionSerializer(subs, many=True).data)
