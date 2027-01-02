"""URL routes for login, register, logout, and account management (/api/auth/...)."""
from django.urls import path
from .views import (
    ChangePasswordView,
    DeactivateAccountView,
    LoginView,
    LogoutView,
    MeView,
    RegisterView,
)

urlpatterns = [
    path('register/', RegisterView.as_view(), name='auth-register'),               # Create account
    path('login/', LoginView.as_view(), name='auth-login'),                        # Sign in & get token
    path('logout/', LogoutView.as_view(), name='auth-logout'),                     # Sign out & delete token
    path('me/', MeView.as_view(), name='auth-me'),                                 # Read/update my account summary
    path('change-password/', ChangePasswordView.as_view(), name='auth-change-password'),  # Update password
    path('deactivate/', DeactivateAccountView.as_view(), name='auth-deactivate'),  # Disable my account
]
