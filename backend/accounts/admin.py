from django.contrib import admin
from django.contrib.auth.admin import UserAdmin as BaseUserAdmin
from .models import User


@admin.register(User)
class UserAdmin(BaseUserAdmin):
    list_display = ('username', 'email', 'role', 'is_verified', 'is_suspended', 'is_active', 'date_joined')
    list_filter = ('role', 'is_verified', 'is_suspended', 'is_active')
    fieldsets = BaseUserAdmin.fieldsets + (
        ('Matrimony Fields', {'fields': ('phone', 'role', 'profile_created_by', 'is_verified', 'is_suspended', 'suspension_reason', 'last_active_at')}),
    )
