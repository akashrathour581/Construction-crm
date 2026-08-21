"""
Root URL configuration.

Everything the SPA talks to lives under `/api/`, which is what `VITE_API_BASE_URL`
points at. Route names follow DRF router conventions (plural, trailing slash) so the
frontend's `endpoints.ts` maps one-to-one.
"""

from django.conf import settings
from django.conf.urls.static import static
from django.contrib import admin
from django.http import JsonResponse
from django.urls import include, path


def healthz(_request):
    """Liveness probe used by Docker and the load balancer."""
    return JsonResponse({"status": "ok"})


def api_index(_request):
    """
    Friendly root for anyone who lands on the API host by mistake.

    `/api/` itself answers 401 for an unauthenticated caller, which reads like a broken
    site to someone who thought this was the application. This says where the app is.
    """
    return JsonResponse(
        {
            "service": "ForgeCRM API",
            "detail": "This is the backend. The web application runs on a different port.",
            "web_app": settings.FRONTEND_BASE_URL,
            "api_root": "/api/",
            "admin": "/admin/",
            "health": "/healthz",
        },
        json_dumps_params={"indent": 2},
    )


urlpatterns = [
    path("", api_index, name="api-index"),
    path("admin/", admin.site.urls),
    path("healthz", healthz, name="healthz"),
    path("api/", include("apps.accounts.urls")),
    path("api/", include("apps.directory.urls")),
    path("api/", include("apps.crm.urls")),
    path("api/", include("apps.bidding.urls")),
    path("api/", include("apps.notifications.urls")),
    path("api/", include("apps.reports.urls")),
    path("api/", include("apps.core.urls")),
]

if settings.DEBUG:
    urlpatterns += static(settings.MEDIA_URL, document_root=settings.MEDIA_ROOT)
