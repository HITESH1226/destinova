"""URL routes for viewing/editing profiles, photos, and preferences (/api/profiles/...)."""
from django.urls import path
from .views import (
    MyPreferencesView,
    MyProfileView,
    PhotoDetailView,
    PhotoUploadView,
    ProfileDetailView,
)

urlpatterns = [
    path('me/', MyProfileView.as_view(), name='my-profile'),                   # My own profile
    path('preferences/', MyPreferencesView.as_view(), name='my-preferences'),  # My partner preferences
    path('photos/', PhotoUploadView.as_view(), name='photo-upload'),           # Upload a profile photo
    path('photos/<int:photo_id>/', PhotoDetailView.as_view(), name='photo-detail'),  # Set primary / delete photo
    path('<str:profile_id>/', ProfileDetailView.as_view(), name='profile-detail'),   # View another member (id or DST-xxxx)
]
