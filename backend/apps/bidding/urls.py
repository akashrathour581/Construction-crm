from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import (
    BidderActivityViewSet,
    BidderViewSet,
    BiddingProjectViewSet,
    CallQueueView,
    DeclineReasonViewSet,
    PackageViewSet,
)

router = DefaultRouter()
router.register("projects", BiddingProjectViewSet, basename="project")
router.register("packages", PackageViewSet, basename="package")
router.register("bidders", BidderViewSet, basename="bidder")
router.register("bidder-activities", BidderActivityViewSet, basename="bidder-activity")
router.register("decline-reasons", DeclineReasonViewSet, basename="decline-reason")
router.register("call-queue", CallQueueView, basename="call-queue")

urlpatterns = [path("", include(router.urls))]
