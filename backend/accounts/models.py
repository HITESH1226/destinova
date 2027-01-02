"""Database table for user accounts (both regular Members and Admins)."""
from django.contrib.auth.models import AbstractUser
from django.db import models


class User(AbstractUser):
    """Custom user model that extends Django's default User with matrimony fields."""

    # Account type: regular member or website administrator
    ROLE_CHOICES = [
        ('user', 'Member'),
        ('admin', 'Admin'),
    ]
    # Who created this matrimony profile
    CREATED_BY_CHOICES = [
        ('self', 'Self'),
        ('parent', 'Parent'),
        ('sibling', 'Sibling'),
        ('friend', 'Friend'),
        ('relative', 'Relative'),
    ]

    email = models.EmailField(unique=True)  # Must be unique per account
    phone = models.CharField(max_length=20, blank=True)
    role = models.CharField(max_length=16, choices=ROLE_CHOICES, default='user')
    profile_created_by = models.CharField(max_length=20, choices=CREATED_BY_CHOICES, default='self')
    is_verified = models.BooleanField(default=False)  # Turned on by Admin after review
    is_suspended = models.BooleanField(default=False)  # Blocks login when True
    suspension_reason = models.TextField(blank=True)
    last_active_at = models.DateTimeField(null=True, blank=True)

    @property
    def is_admin_role(self):
        """Return True if this user has admin access."""
        return bool(self.is_staff or self.is_superuser or self.role == 'admin')

    def __str__(self):
        return f"{self.email} ({self.role})"
