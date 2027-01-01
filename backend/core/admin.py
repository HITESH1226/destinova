from django.contrib import admin
from .models import Coupon, MembershipPlan, Payment, Subscription, SuccessStory

admin.site.register(MembershipPlan)
admin.site.register(Coupon)
admin.site.register(Subscription)
admin.site.register(Payment)
admin.site.register(SuccessStory)
