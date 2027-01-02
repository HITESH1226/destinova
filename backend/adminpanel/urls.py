"""URL routes for Admin Panel management & moderation (/api/admin/...)."""
from django.urls import path
from .views import (
    AdminApprovalsQueueView,
    AdminCouponDetailView,
    AdminCouponsView,
    AdminOverviewView,
    AdminPaymentRefundView,
    AdminPaymentVerifyView,
    AdminPaymentsListView,
    AdminPhotoModerateView,
    AdminPlanDetailView,
    AdminPlansView,
    AdminReportResolveView,
    AdminReportsListView,
    AdminStoriesView,
    AdminStoryDetailView,
    AdminUserActionView,
    AdminUsersListView,
)

urlpatterns = [
    path('overview/', AdminOverviewView.as_view(), name='admin-overview'),                   # KPI stats & charts
    path('users/', AdminUsersListView.as_view(), name='admin-users'),                        # Search all members
    path('users/<int:user_id>/action/', AdminUserActionView.as_view(), name='admin-user-action'),  # Verify/suspend/delete
    path('approvals/', AdminApprovalsQueueView.as_view(), name='admin-approvals'),           # Pending profiles & photos
    path('photos/<int:photo_id>/moderate/', AdminPhotoModerateView.as_view(), name='admin-photo-moderate'),
    path('reports/', AdminReportsListView.as_view(), name='admin-reports'),                  # Safety reports queue
    path('reports/<int:report_id>/resolve/', AdminReportResolveView.as_view(), name='admin-report-resolve'),
    path('plans/', AdminPlansView.as_view(), name='admin-plans'),                            # Manage membership plans
    path('plans/<int:plan_id>/', AdminPlanDetailView.as_view(), name='admin-plan-detail'),
    path('payments/', AdminPaymentsListView.as_view(), name='admin-payments'),               # Payment ledger
    path('payments/<int:payment_id>/verify/', AdminPaymentVerifyView.as_view(), name='admin-payment-verify'),
    path('payments/<int:payment_id>/refund/', AdminPaymentRefundView.as_view(), name='admin-payment-refund'),
    path('coupons/', AdminCouponsView.as_view(), name='admin-coupons'),                      # Manage promo codes
    path('coupons/<int:coupon_id>/', AdminCouponDetailView.as_view(), name='admin-coupon-detail'),
    path('stories/', AdminStoriesView.as_view(), name='admin-stories'),                      # Manage success stories
    path('stories/<int:story_id>/', AdminStoryDetailView.as_view(), name='admin-story-detail'),
]
