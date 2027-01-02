"""Main URL router — connects all backend API apps, media files, and the React frontend."""
import mimetypes
from pathlib import Path
from django.conf import settings
from django.contrib import admin
from django.http import FileResponse, Http404, HttpResponse
from django.urls import include, path, re_path
from django.views.static import serve


def serve_spa(request, resource_path=''):
    """Serve built React files from frontend/dist/, falling back to index.html for page routes."""
    dist_dir = Path(settings.FRONTEND_DIST_DIR).resolve()
    if not dist_dir.exists():
        return HttpResponse(
            'Frontend build not found. Run "npm run build" inside frontend/.',
            status=503,
            content_type='text/plain',
        )

    cleaned = (resource_path or '').lstrip('/')
    if cleaned:
        target = (dist_dir / cleaned).resolve()
        # Safety check: block path-traversal attempts outside frontend/dist/
        if dist_dir in target.parents and target.is_file():
            content_type, _ = mimetypes.guess_type(str(target))
            return FileResponse(open(target, 'rb'), content_type=content_type or 'application/octet-stream')

    index_file = dist_dir / 'index.html'
    if not index_file.is_file():
        raise Http404('index.html not found.')
    return FileResponse(open(index_file, 'rb'), content_type='text/html; charset=utf-8')


urlpatterns = [
    path('django-admin/', admin.site.urls),          # Built-in Django admin database browser
    path('api/auth/', include('accounts.urls')),     # Login, register, logout, password
    path('api/profiles/', include('profiles.urls')), # Profile details, photos, preferences
    path('api/match/', include('matchmaking.urls')), # Dashboard, discover, interests, chat
    path('api/public/', include('core.urls')),       # Landing, plans, stories, payments
    path('api/admin/', include('adminpanel.urls')),  # Custom Admin Panel APIs
    re_path(r'^media/(?P<path>.*)$', serve, {'document_root': settings.MEDIA_ROOT}),  # Uploaded images
    # Everything else goes to React Router (SPA)
    re_path(r'^(?!api/|django-admin/|media/|static/)(?P<resource_path>.*)$', serve_spa),
]
