"""URL routes for public landing data, plans, stories, coupons, and payments (/api/public/...)."""
from django.urls import path
from .views import (
    ConfirmPaymentView,
    InitiatePaymentView,
    LandingView,
    MyPaymentsView,
    MySubscriptionsView,
    PaymentReceiptView,
    PlanListView,
    StoryListView,
    SubscribePlanView,
    ValidateCouponView,
)

urlpatterns = [
    path('landing/', LandingView.as_view(), name='public-landing'),                  # Homepage stats + stories + plans
    path('plans/', PlanListView.as_view(), name='public-plans'),                     # List active plans
    path('stories/', StoryListView.as_view(), name='public-stories'),                # List published stories
    path('coupons/validate/', ValidateCouponView.as_view(), name='validate-coupon'), # Preview promo discount
    path('payments/initiate/', InitiatePaymentView.as_view(), name='payment-initiate'),  # Step 1: create order
    path('payments/confirm/', ConfirmPaymentView.as_view(), name='payment-confirm'),     # Step 2: submit UTR / pay
    path('payments/my/', MyPaymentsView.as_view(), name='my-payments'),              # My payment history
    path('payments/<str:order_id>/receipt/', PaymentReceiptView.as_view(), name='payment-receipt'),
    path('subscribe/', SubscribePlanView.as_view(), name='subscribe-plan'),          # Direct test subscribe
    path('my-subscriptions/', MySubscriptionsView.as_view(), name='my-subscriptions'),
]
