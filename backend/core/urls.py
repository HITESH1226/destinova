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
    path('landing/', LandingView.as_view(), name='public-landing'),
    path('plans/', PlanListView.as_view(), name='public-plans'),
    path('stories/', StoryListView.as_view(), name='public-stories'),
    path('coupons/validate/', ValidateCouponView.as_view(), name='validate-coupon'),
    path('payments/initiate/', InitiatePaymentView.as_view(), name='payment-initiate'),
    path('payments/confirm/', ConfirmPaymentView.as_view(), name='payment-confirm'),
    path('payments/my/', MyPaymentsView.as_view(), name='my-payments'),
    path('payments/<str:order_id>/receipt/', PaymentReceiptView.as_view(), name='payment-receipt'),
    path('subscribe/', SubscribePlanView.as_view(), name='subscribe-plan'),
    path('my-subscriptions/', MySubscriptionsView.as_view(), name='my-subscriptions'),
]
