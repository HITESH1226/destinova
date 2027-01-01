from django.contrib import admin
from .models import (
    Block,
    ContactUnlock,
    Conversation,
    IgnoredProfile,
    Interest,
    Message,
    Notification,
    ProfileView,
    Report,
    Shortlist,
)

admin.site.register(Interest)
admin.site.register(Shortlist)
admin.site.register(IgnoredProfile)
admin.site.register(Block)
admin.site.register(ProfileView)
admin.site.register(Conversation)
admin.site.register(Message)
admin.site.register(Notification)
admin.site.register(Report)
admin.site.register(ContactUnlock)
