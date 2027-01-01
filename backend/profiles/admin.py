from django.contrib import admin
from .models import PartnerPreference, Profile, ProfilePhoto


@admin.register(Profile)
class ProfileAdmin(admin.ModelAdmin):
    list_display = ('profile_code', 'full_name', 'gender', 'city', 'religion', 'approval_status', 'is_hidden')
    list_filter = ('approval_status', 'gender', 'religion', 'is_hidden')
    search_fields = ('profile_code', 'full_name', 'city', 'user__email')


@admin.register(ProfilePhoto)
class ProfilePhotoAdmin(admin.ModelAdmin):
    list_display = ('id', 'profile', 'is_primary', 'moderation_status', 'uploaded_at')
    list_filter = ('moderation_status', 'is_primary')


@admin.register(PartnerPreference)
class PartnerPreferenceAdmin(admin.ModelAdmin):
    list_display = ('user', 'preferred_gender', 'min_age', 'max_age')
