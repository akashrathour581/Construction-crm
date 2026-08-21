from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import AuditLogViewSet, MetaView

router = DefaultRouter()
router.register("audit", AuditLogViewSet, basename="audit")

urlpatterns = [
    path("meta/", MetaView.as_view(), name="meta"),
    path("", include(router.urls)),
]
