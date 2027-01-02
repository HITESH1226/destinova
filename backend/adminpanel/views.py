"""Admin-only API views (protected by IsAdminRole) for managing users, approvals, reports, payments, and content."""
from datetime import timedelta
from django.contrib.auth import get_user_model
from django.db import transaction
from django.db.models import Count, Q, Sum
from django.shortcuts import get_object_or_404
from django.utils import timezone
from rest_framework import status
from rest_framework.parsers import FormParser, JSONParser, MultiPartParser
from rest_framework.response import Response
from rest_framework.views import APIView

from accounts.permissions import IsAdminRole
from core.models import Coupon, MembershipPlan, Payment, Subscription, SuccessStory
from core.serializers import (
    CouponSerializer,
    MembershipPlanSerializer,
    PaymentSerializer,
    SubscriptionSerializer,
    SuccessStorySerializer,
)
from matchmaking.models import Interest, Message, Notification, Report
from profiles.models import Profile, ProfilePhoto

User = get_user_model()


# ---------------------------------------------------------------------------
# Dashboard KPIs & User Management
# ---------------------------------------------------------------------------

class AdminOverviewView(APIView):
    """GET /api/admin/overview/ - Summary counts, revenue, charts, and newest members."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        members = User.objects.filter(role='user')
        profiles = Profile.objects.filter(user__role='user')

        total_revenue = Payment.objects.filter(status='success').aggregate(total=Sum('total_amount'))['total'] or 0
        awaiting_payments = Payment.objects.filter(status='awaiting_verification').count()
        pending_profiles = profiles.filter(approval_status='pending').count()
        pending_photos = ProfilePhoto.objects.filter(moderation_status='pending').count()
        open_reports = Report.objects.filter(status='open').count()

        religion_dist = list(
            profiles.exclude(religion='')
            .values('religion')
            .annotate(count=Count('id'))
            .order_by('-count')[:6]
        )
        city_dist = list(
            profiles.exclude(city='')
            .values('city')
            .annotate(count=Count('id'))
            .order_by('-count')[:6]
        )
        gender_dist = list(
            profiles.values('gender').annotate(count=Count('id')).order_by('-count')
        )

        recent_users = (
            User.objects.select_related('profile')
            .filter(role='user')
            .order_by('-date_joined')[:6]
        )

        return Response({
            'kpis': {
                'total_users': members.count(),
                'verified_users': members.filter(is_verified=True).count(),
                'suspended_users': members.filter(is_suspended=True).count(),
                'approved_profiles': profiles.filter(approval_status='approved').count(),
                'pending_profiles': pending_profiles,
                'pending_photos': pending_photos,
                'total_interests': Interest.objects.count(),
                'accepted_matches': Interest.objects.filter(status='accepted').count(),
                'total_messages': Message.objects.count(),
                'open_reports': open_reports,
                'active_subscriptions': Subscription.objects.filter(status='active', ends_at__gt=timezone.now()).count(),
                'awaiting_payments': awaiting_payments,
                'total_revenue': float(total_revenue),
            },
            'distributions': {
                'religion': religion_dist,
                'city': city_dist,
                'gender': gender_dist,
            },
            'recent_users': [
                {
                    'id': u.id,
                    'email': u.email,
                    'full_name': getattr(getattr(u, 'profile', None), 'full_name', u.username),
                    'profile_code': getattr(getattr(u, 'profile', None), 'profile_code', ''),
                    'city': getattr(getattr(u, 'profile', None), 'city', ''),
                    'approval_status': getattr(getattr(u, 'profile', None), 'approval_status', 'pending'),
                    'is_verified': u.is_verified,
                    'is_suspended': u.is_suspended,
                    'date_joined': u.date_joined,
                }
                for u in recent_users
            ],
        })


class AdminUsersListView(APIView):
    """GET /api/admin/users/ - Search and filter all regular member accounts."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = User.objects.select_related('profile').filter(role='user').order_by('-date_joined')

        q = request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(email__icontains=q)
                | Q(username__icontains=q)
                | Q(profile__full_name__icontains=q)
                | Q(profile__profile_code__icontains=q)
                | Q(profile__city__icontains=q)
            )
        status_filter = request.query_params.get('status', '').lower()
        if status_filter == 'verified':
            qs = qs.filter(is_verified=True)
        elif status_filter == 'suspended':
            qs = qs.filter(is_suspended=True)
        elif status_filter == 'pending':
            qs = qs.filter(profile__approval_status='pending')
        elif status_filter == 'approved':
            qs = qs.filter(profile__approval_status='approved')
        elif status_filter == 'rejected':
            qs = qs.filter(profile__approval_status='rejected')

        gender = request.query_params.get('gender', '').lower()
        if gender in ('male', 'female', 'other'):
            qs = qs.filter(profile__gender=gender)

        users = qs[:100]
        data = []
        for u in users:
            prof = getattr(u, 'profile', None)
            active_sub = u.subscriptions.select_related('plan').filter(
                status='active', ends_at__gt=timezone.now()
            ).first()
            data.append({
                'id': u.id,
                'email': u.email,
                'phone': u.phone,
                'is_verified': u.is_verified,
                'is_suspended': u.is_suspended,
                'suspension_reason': u.suspension_reason,
                'is_active': u.is_active,
                'date_joined': u.date_joined,
                'last_active_at': u.last_active_at,
                'profile_id': prof.id if prof else None,
                'profile_code': prof.profile_code if prof else '',
                'full_name': prof.full_name if prof else u.username,
                'gender': prof.gender if prof else '',
                'age': prof.age if prof else None,
                'city': prof.city if prof else '',
                'religion': prof.religion if prof else '',
                'profession': prof.profession if prof else '',
                'approval_status': prof.approval_status if prof else 'pending',
                'completeness_score': prof.completeness_score if prof else 0,
                'active_plan': active_sub.plan.name if active_sub else 'Free',
            })
        return Response({'count': len(data), 'results': data})


class AdminUserActionView(APIView):
    """POST/DELETE /api/admin/users/<id>/action/ - Verify, suspend, approve/reject, or delete a user."""
    permission_classes = [IsAdminRole]

    def post(self, request, user_id):
        user = get_object_or_404(User, id=user_id, role='user')
        action = str(request.data.get('action', '')).lower()
        reason = str(request.data.get('reason', '')).strip()

        if action == 'verify':
            user.is_verified = True
            user.save(update_fields=['is_verified'])
            Notification.objects.create(
                user=user,
                category='moderation',
                title='Account Verified',
                body='Your profile has been awarded the Verified Member badge.',
                link='/my-profile',
            )
        elif action == 'unverify':
            user.is_verified = False
            user.save(update_fields=['is_verified'])
        elif action == 'suspend':
            user.is_suspended = True
            user.suspension_reason = reason or 'Suspended by administrator.'
            user.save(update_fields=['is_suspended', 'suspension_reason'])
        elif action == 'unsuspend':
            user.is_suspended = False
            user.suspension_reason = ''
            user.save(update_fields=['is_suspended', 'suspension_reason'])
        elif action == 'approve_profile':
            prof = getattr(user, 'profile', None)
            if prof:
                prof.approval_status = 'approved'
                prof.rejection_reason = ''
                prof.save(update_fields=['approval_status', 'rejection_reason'])
                Notification.objects.create(
                    user=user,
                    category='moderation',
                    title='Profile Approved!',
                    body='Your profile is now live and visible to other members.',
                    link='/dashboard',
                )
        elif action == 'reject_profile':
            prof = getattr(user, 'profile', None)
            if prof:
                prof.approval_status = 'rejected'
                prof.rejection_reason = reason or 'Please review your profile details and update.'
                prof.save(update_fields=['approval_status', 'rejection_reason'])
                Notification.objects.create(
                    user=user,
                    category='moderation',
                    title='Profile Needs Changes',
                    body=prof.rejection_reason,
                    link='/my-profile',
                )
        else:
            return Response({'detail': 'Invalid action.'}, status=status.HTTP_400_BAD_REQUEST)

        return Response({'message': f'Action "{action}" applied.', 'user_id': user.id})

    def delete(self, request, user_id):
        user = get_object_or_404(User, id=user_id, role='user')
        user.delete()
        return Response({'message': 'User account deleted permanently.'})


# ---------------------------------------------------------------------------
# Profile & Photo Approval Queue
# ---------------------------------------------------------------------------

class AdminApprovalsQueueView(APIView):
    """GET /api/admin/approvals/ - List pending profiles and pending photos awaiting review."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        pending_profiles = (
            Profile.objects.select_related('user')
            .filter(approval_status='pending', user__role='user')
            .order_by('created_at')
        )
        pending_photos = (
            ProfilePhoto.objects.select_related('profile__user')
            .filter(moderation_status='pending')
            .order_by('uploaded_at')
        )
        return Response({
            'profiles': [
                {
                    'id': p.id,
                    'user_id': p.user_id,
                    'profile_code': p.profile_code,
                    'full_name': p.full_name,
                    'email': p.user.email,
                    'gender': p.gender,
                    'age': p.age,
                    'city': p.city,
                    'religion': p.religion,
                    'education': p.education,
                    'profession': p.profession,
                    'about_me': p.about_me,
                    'completeness_score': p.completeness_score,
                    'created_at': p.created_at,
                }
                for p in pending_profiles
            ],
            'photos': [
                {
                    'id': ph.id,
                    'profile_id': ph.profile_id,
                    'profile_code': ph.profile.profile_code,
                    'full_name': ph.profile.full_name,
                    'is_primary': ph.is_primary,
                    'url': request.build_absolute_uri(ph.image.url) if ph.image else None,
                    'uploaded_at': ph.uploaded_at,
                }
                for ph in pending_photos
            ],
        })


class AdminPhotoModerateView(APIView):
    """POST /api/admin/photos/<id>/moderate/ - Approve or reject an uploaded profile photo."""
    permission_classes = [IsAdminRole]

    def post(self, request, photo_id):
        photo = get_object_or_404(ProfilePhoto.objects.select_related('profile__user'), id=photo_id)
        action = str(request.data.get('action', '')).lower()
        reason = str(request.data.get('reason', '')).strip()
        if action == 'approve':
            photo.moderation_status = 'approved'
            photo.rejection_reason = ''
            photo.save(update_fields=['moderation_status', 'rejection_reason'])
            Notification.objects.create(
                user=photo.profile.user,
                category='moderation',
                title='Photo Approved',
                body='Your uploaded profile photo has been approved and is now live.',
                link='/my-profile',
            )
        elif action == 'reject':
            photo.moderation_status = 'rejected'
            photo.rejection_reason = reason or 'Photo did not meet community guidelines.'
            photo.save(update_fields=['moderation_status', 'rejection_reason'])
            Notification.objects.create(
                user=photo.profile.user,
                category='moderation',
                title='Photo Rejected',
                body=photo.rejection_reason,
                link='/my-profile',
            )
        else:
            return Response({'detail': 'Action must be approve or reject.'}, status=status.HTTP_400_BAD_REQUEST)
        return Response({'id': photo.id, 'moderation_status': photo.moderation_status})


# ---------------------------------------------------------------------------
# Safety Reports
# ---------------------------------------------------------------------------

class AdminReportsListView(APIView):
    """GET /api/admin/reports/ - View filed safety reports filtered by status."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        status_filter = request.query_params.get('status', '').lower()
        qs = Report.objects.select_related(
            'reporter__profile', 'reported_user__profile', 'resolved_by'
        ).all()
        if status_filter in ('open', 'resolved', 'dismissed'):
            qs = qs.filter(status=status_filter)

        return Response([
            {
                'id': r.id,
                'reason': r.reason,
                'reason_label': r.get_reason_display(),
                'description': r.description,
                'status': r.status,
                'admin_note': r.admin_note,
                'reporter_email': r.reporter.email,
                'reporter_name': getattr(getattr(r.reporter, 'profile', None), 'full_name', r.reporter.username),
                'reported_user_id': r.reported_user_id,
                'reported_email': r.reported_user.email,
                'reported_name': getattr(getattr(r.reported_user, 'profile', None), 'full_name', r.reported_user.username),
                'reported_code': getattr(getattr(r.reported_user, 'profile', None), 'profile_code', ''),
                'reported_is_suspended': r.reported_user.is_suspended,
                'resolved_by': r.resolved_by.email if r.resolved_by else None,
                'created_at': r.created_at,
                'resolved_at': r.resolved_at,
            }
            for r in qs
        ])


class AdminReportResolveView(APIView):
    """POST /api/admin/reports/<id>/resolve/ - Resolve or dismiss a report (optionally suspend user)."""
    permission_classes = [IsAdminRole]

    def post(self, request, report_id):
        report = get_object_or_404(Report.objects.select_related('reported_user'), id=report_id)
        action = str(request.data.get('action', '')).lower()
        admin_note = str(request.data.get('admin_note', '')).strip()
        suspend_user = bool(request.data.get('suspend_user', False))

        if action not in ('resolve', 'dismiss'):
            return Response({'detail': 'Action must be resolve or dismiss.'}, status=status.HTTP_400_BAD_REQUEST)

        report.status = 'resolved' if action == 'resolve' else 'dismissed'
        report.admin_note = admin_note
        report.resolved_by = request.user
        report.resolved_at = timezone.now()
        report.save(update_fields=['status', 'admin_note', 'resolved_by', 'resolved_at'])

        if action == 'resolve' and suspend_user:
            target = report.reported_user
            target.is_suspended = True
            target.suspension_reason = admin_note or f'Suspended after report: {report.get_reason_display()}'
            target.save(update_fields=['is_suspended', 'suspension_reason'])

        return Response({'id': report.id, 'status': report.status})


# ---------------------------------------------------------------------------
# Plans, Payments, Coupons & Refunds
# ---------------------------------------------------------------------------

class AdminPlansView(APIView):
    """GET/POST /api/admin/plans/ - List or create membership plans."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        plans = MembershipPlan.objects.all()
        subs = Subscription.objects.select_related('user', 'plan').all()[:50]
        return Response({
            'plans': MembershipPlanSerializer(plans, many=True).data,
            'subscriptions': SubscriptionSerializer(subs, many=True).data,
        })

    def post(self, request):
        serializer = MembershipPlanSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        plan = serializer.save()
        return Response(MembershipPlanSerializer(plan).data, status=status.HTTP_201_CREATED)


class AdminPlanDetailView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, plan_id):
        plan = get_object_or_404(MembershipPlan, id=plan_id)
        serializer = MembershipPlanSerializer(plan, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, plan_id):
        plan = get_object_or_404(MembershipPlan, id=plan_id)
        if plan.subscriptions.exists() or plan.payments.exists():
            plan.is_active = False
            plan.save(update_fields=['is_active'])
            return Response({'message': 'Plan has transaction history and was archived instead of deleted.'})
        plan.delete()
        return Response({'message': 'Plan deleted.'})


class AdminPaymentsListView(APIView):
    """GET /api/admin/payments/ - Searchable payment ledger with revenue summary totals."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        qs = Payment.objects.select_related('user__profile', 'plan', 'coupon').all()
        status_filter = request.query_params.get('status', '').lower()
        if status_filter in ('pending', 'awaiting_verification', 'success', 'failed', 'refunded'):
            qs = qs.filter(status=status_filter)
        q = request.query_params.get('q', '').strip()
        if q:
            qs = qs.filter(
                Q(order_id__icontains=q)
                | Q(transaction_id__icontains=q)
                | Q(invoice_number__icontains=q)
                | Q(user__email__icontains=q)
            )
        all_payments = Payment.objects.all()
        summary = {
            'collected_total': float(all_payments.filter(status='success').aggregate(t=Sum('total_amount'))['t'] or 0),
            'refunded_total': float(all_payments.filter(status='refunded').aggregate(t=Sum('total_amount'))['t'] or 0),
            'awaiting_count': all_payments.filter(status='awaiting_verification').count(),
            'pending_count': all_payments.filter(status='pending').count(),
            'failed_count': all_payments.filter(status='failed').count(),
            'paid_count': all_payments.filter(status='success').count(),
        }
        return Response({
            'summary': summary,
            'results': PaymentSerializer(qs[:100], many=True).data,
        })


class AdminPaymentVerifyView(APIView):
    """POST /api/admin/payments/<id>/verify/ - Approve or reject a submitted UPI payment."""

    permission_classes = [IsAdminRole]

    def post(self, request, payment_id):
        payment = get_object_or_404(Payment.objects.select_related('plan', 'coupon', 'user'), id=payment_id)
        if payment.status != 'awaiting_verification':
            return Response(
                {'detail': f'Payment is {payment.status}, not awaiting verification.'},
                status=status.HTTP_400_BAD_REQUEST,
            )
        action = str(request.data.get('action', '')).lower()
        note = str(request.data.get('note', '')).strip()

        if action == 'approve':
            now = timezone.now()
            with transaction.atomic():
                Subscription.objects.filter(user=payment.user, status='active').update(status='expired')
                sub = Subscription.objects.create(
                    user=payment.user,
                    plan=payment.plan,
                    amount_paid=payment.total_amount,
                    status='active',
                    contact_unlocks_remaining=payment.plan.contact_unlocks,
                    payment_ref=payment.transaction_id or payment.order_id,
                    starts_at=now,
                    ends_at=now + timedelta(days=payment.plan.duration_days),
                )
                payment.subscription = sub
                payment.invoice_number = f"INV-{now.year}-{payment.id:05d}"
                payment.status = 'success'
                payment.paid_at = now
                payment.failure_reason = ''
                payment.save(update_fields=['subscription', 'invoice_number', 'status', 'paid_at', 'failure_reason'])
                if payment.coupon_id:
                    coupon = payment.coupon
                    coupon.used_count += 1
                    coupon.save(update_fields=['used_count'])
                Notification.objects.create(
                    user=payment.user,
                    category='system',
                    title=f'QR Payment Verified · {payment.plan.name} Active!',
                    body=f'Your payment of ₹{payment.total_amount} (Invoice {payment.invoice_number}) is verified. Plan active until {sub.ends_at.strftime("%d %b %Y")}.',
                    link='/membership',
                )
            return Response(PaymentSerializer(payment).data)
        elif action == 'reject':
            payment.status = 'failed'
            payment.failure_reason = note or 'UPI QR payment could not be verified. Please contact support or retry.'
            payment.save(update_fields=['status', 'failure_reason'])
            Notification.objects.create(
                user=payment.user,
                category='system',
                title=f'Payment Verification Failed ({payment.order_id})',
                body=payment.failure_reason,
                link='/membership',
            )
            return Response(PaymentSerializer(payment).data)
        return Response({'detail': 'Action must be approve or reject.'}, status=status.HTTP_400_BAD_REQUEST)


class AdminPaymentRefundView(APIView):
    """POST /api/admin/payments/<id>/refund/ - Refund a paid order and cancel its active plan."""
    permission_classes = [IsAdminRole]

    def post(self, request, payment_id):
        payment = get_object_or_404(Payment.objects.select_related('subscription', 'plan'), id=payment_id)
        if payment.status != 'success':
            return Response({'detail': 'Only successful payments can be refunded.'}, status=status.HTTP_400_BAD_REQUEST)
        payment.status = 'refunded'
        payment.refunded_at = timezone.now()
        payment.save(update_fields=['status', 'refunded_at'])
        if payment.subscription and payment.subscription.status == 'active':
            payment.subscription.status = 'cancelled'
            payment.subscription.save(update_fields=['status'])
        Notification.objects.create(
            user=payment.user,
            category='system',
            title=f'Refund Processed ({payment.invoice_number or payment.order_id})',
            body=f'Your payment of ₹{payment.total_amount} for {payment.plan.name} has been refunded.',
            link='/membership',
        )
        return Response(PaymentSerializer(payment).data)


# ---------------------------------------------------------------------------
# Promo Coupons & Success Stories CMS
# ---------------------------------------------------------------------------

class AdminCouponsView(APIView):
    """GET/POST /api/admin/coupons/ - List or create discount coupons."""
    permission_classes = [IsAdminRole]

    def get(self, request):
        return Response(CouponSerializer(Coupon.objects.all(), many=True).data)

    def post(self, request):
        serializer = CouponSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        coupon = serializer.save()
        return Response(CouponSerializer(coupon).data, status=status.HTTP_201_CREATED)


class AdminCouponDetailView(APIView):
    permission_classes = [IsAdminRole]

    def patch(self, request, coupon_id):
        coupon = get_object_or_404(Coupon, id=coupon_id)
        serializer = CouponSerializer(coupon, data=request.data, partial=True)
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, coupon_id):
        coupon = get_object_or_404(Coupon, id=coupon_id)
        coupon.delete()
        return Response({'message': 'Coupon deleted.'})


class AdminStoriesView(APIView):
    """GET/POST /api/admin/stories/ - List or publish wedding success stories (supports photo upload)."""
    permission_classes = [IsAdminRole]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def get(self, request):
        return Response(SuccessStorySerializer(SuccessStory.objects.all(), many=True, context={'request': request}).data)

    def post(self, request):
        serializer = SuccessStorySerializer(data=request.data, context={'request': request})
        serializer.is_valid(raise_exception=True)
        story = serializer.save()
        return Response(SuccessStorySerializer(story, context={'request': request}).data, status=status.HTTP_201_CREATED)


class AdminStoryDetailView(APIView):
    permission_classes = [IsAdminRole]
    parser_classes = [MultiPartParser, FormParser, JSONParser]

    def patch(self, request, story_id):
        story = get_object_or_404(SuccessStory, id=story_id)
        serializer = SuccessStorySerializer(story, data=request.data, partial=True, context={'request': request})
        serializer.is_valid(raise_exception=True)
        serializer.save()
        return Response(serializer.data)

    def delete(self, request, story_id):
        story = get_object_or_404(SuccessStory, id=story_id)
        if story.photo:
            story.photo.delete(save=False)
        story.delete()
        return Response({'message': 'Success story deleted.'})
