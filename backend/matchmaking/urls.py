"""URL routes for matching, interests, chat, safety actions, and notifications (/api/match/...)."""
from django.urls import path
from .views import (
    BlockedListView,
    ConversationListView,
    ConversationMessagesView,
    DiscoverProfilesView,
    InterestListCreateView,
    InterestRespondView,
    MarkNotificationsReadView,
    NotificationListView,
    ProfileViewersView,
    ReportUserView,
    ToggleBlockView,
    ToggleIgnoreView,
    ToggleShortlistView,
    UnlockContactView,
    UserDashboardView,
)

urlpatterns = [
    path('dashboard/', UserDashboardView.as_view(), name='user-dashboard'),              # Home dashboard stats
    path('discover/', DiscoverProfilesView.as_view(), name='discover-profiles'),         # Search & filter matches
    path('interests/', InterestListCreateView.as_view(), name='interests-list-create'),  # List / send interests
    path('interests/<int:interest_id>/respond/', InterestRespondView.as_view(), name='interests-respond'),
    path('shortlist/<int:user_id>/', ToggleShortlistView.as_view(), name='toggle-shortlist'),
    path('ignore/<int:user_id>/', ToggleIgnoreView.as_view(), name='toggle-ignore'),
    path('block/<int:user_id>/', ToggleBlockView.as_view(), name='toggle-block'),
    path('blocks/', BlockedListView.as_view(), name='blocked-list'),
    path('report/', ReportUserView.as_view(), name='report-user'),
    path('unlock-contact/<int:user_id>/', UnlockContactView.as_view(), name='unlock-contact'),
    path('conversations/', ConversationListView.as_view(), name='conversations-list'),
    path('conversations/<int:user_id>/messages/', ConversationMessagesView.as_view(), name='conversation-messages'),
    path('notifications/', NotificationListView.as_view(), name='notifications-list'),
    path('notifications/mark-read/', MarkNotificationsReadView.as_view(), name='notifications-read'),
    path('views/', ProfileViewersView.as_view(), name='profile-viewers'),                # Who viewed my profile
]
