from django.urls import include, path
from rest_framework.routers import DefaultRouter

from .views import InteractionViewSet, OpportunityViewSet, ProposalViewSet, TaskViewSet

router = DefaultRouter()
router.register("opportunities", OpportunityViewSet, basename="opportunity")
router.register("interactions", InteractionViewSet, basename="interaction")
router.register("tasks", TaskViewSet, basename="task")
router.register("proposals", ProposalViewSet, basename="proposal")

urlpatterns = [path("", include(router.urls))]
