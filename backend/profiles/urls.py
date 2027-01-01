from django.urls import path
from .views import (
    MyPreferencesView,
    MyProfileView,
    PhotoDetailView,
    PhotoUploadView,
    ProfileDetailView,
)

urlpatterns = [
    path('me/', MyProfileView.as_view(), name='my-profile'),
    path('preferences/', MyPreferencesView.as_view(), name='my-preferences'),
    path('photos/', PhotoUploadView.as_view(), name='photo-upload'),
    path('photos/<int:photo_id>/', PhotoDetailView.as_view(), name='photo-detail'),
    path('<str:profile_id>/', ProfileDetailView.as_view(), name='profile-detail'),
]
