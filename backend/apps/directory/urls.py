from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import CompanyViewSet, ContactViewSet, DirectoryViewSet, TradeViewSet

router = DefaultRouter()
router.register("companies", CompanyViewSet, basename="company")
router.register("contacts", ContactViewSet, basename="contact")
router.register("trades", TradeViewSet, basename="trade")
router.register("directory", DirectoryViewSet, basename="directory")

urlpatterns = [path("", include(router.urls))]
