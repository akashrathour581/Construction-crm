"""Cross-cutting endpoints: capability metadata and the audit log."""

from __future__ import annotations

from django.conf import settings
from rest_framework import mixins, viewsets
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from .models import AuditLog
from .permissions import (
    ACTIONS,
    ALL_CAPABILITIES,
    RESOURCES,
    ROLE_CHOICES,
    ROLE_DESCRIPTIONS,
    RequiresCapability,
    capabilities_for_role,
)
from .serializers import UserSummarySerializer


class MetaView(APIView):
    """
    Everything the client needs to render role-aware UI without hardcoding it.

    Serving the permission matrix from the server means the frontend's copy can never
    drift out of date — it is the same data that gates the API.
    """

    permission_classes = [IsAuthenticated]

    def get(self, request):
        return Response(
            {
                "roles": [
                    {
                        "value": value,
                        "label": label,
                        "description": ROLE_DESCRIPTIONS.get(value, ""),
                        "capabilities": capabilities_for_role(value),
                    }
                    for value, label in ROLE_CHOICES
                ],
                "resources": list(RESOURCES),
                "actions": list(ACTIONS),
                "capabilities": list(ALL_CAPABILITIES),
                "settings": {
                    "going_cold_days": settings.GOING_COLD_DAYS,
                    "proposal_aging_days": settings.PROPOSAL_AGING_DAYS,
                },
            }
        )


class AuditLogViewSet(mixins.ListModelMixin, viewsets.GenericViewSet):
    """
    Read-only audit trail (Module 18). Restricted to roles that can manage users, since
    it exposes who did what across the whole workspace.
    """

    queryset = AuditLog.objects.select_related("actor").all()
    permission_classes = [IsAuthenticated, RequiresCapability.of("users:manage")]
    filterset_fields = ["action", "object_type", "object_id", "actor"]
    search_fields = ["object_label", "summary"]
    ordering_fields = ["created_at", "action"]
    ordering = ["-created_at"]

    def get_serializer_class(self):
        from rest_framework import serializers

        class _Serializer(serializers.ModelSerializer):
            actor = UserSummarySerializer(read_only=True)

            class Meta:
                model = AuditLog
                fields = (
                    "id",
                    "actor",
                    "action",
                    "object_type",
                    "object_id",
                    "object_label",
                    "summary",
                    "changes",
                    "created_at",
                )

        return _Serializer
