"""
ViewSet building blocks.

`BusinessViewSet` is what every business resource inherits. It wires up in one place the
things the spec requires everywhere: capability checks, archive instead of delete,
restore, audit entries, and search/filter/order support.
"""

from __future__ import annotations

from datetime import date, datetime
from decimal import Decimal

from rest_framework import status, viewsets
from rest_framework.decorators import action
from rest_framework.response import Response

from .middleware import bind_current_user
from .models import AuditLog, record_audit
from .permissions import CapabilityPermission, can_view_financials


class AuditedMixin:
    """Records create/update/status transitions against the authenticated user."""

    audit_label = ""

    def perform_create(self, serializer):
        instance = serializer.save()
        record_audit(
            actor=self.request.user,
            action=AuditLog.Action.CREATED,
            obj=instance,
            summary=f"Created {self.audit_label or instance.__class__.__name__}",
            request=self.request,
        )
        return instance

    def perform_update(self, serializer):
        # Capture the before-state of the fields actually being changed so the audit log
        # says what moved, not just that something did.
        previous = {
            field: _serialise(getattr(serializer.instance, field, None))
            for field in serializer.validated_data
            if hasattr(serializer.instance, field)
        }
        instance = serializer.save()
        changes = {
            field: {"from": before, "to": _serialise(getattr(instance, field, None))}
            for field, before in previous.items()
            if before != _serialise(getattr(instance, field, None))
        }
        if changes:
            record_audit(
                actor=self.request.user,
                action=AuditLog.Action.UPDATED,
                obj=instance,
                summary=f"Updated {', '.join(sorted(changes))}"[:255],
                changes=changes,
                request=self.request,
            )
        return instance


class ArchiveMixin:
    """
    Archive/restore instead of hard delete (Module 17).

    `DELETE` is remapped to archive so an accidental delete from any client is
    recoverable, and the timeline attached to the record survives.
    """

    def destroy(self, request, *args, **kwargs):
        instance = self.get_object()
        reason = request.data.get("reason", "") if isinstance(request.data, dict) else ""
        instance.archive(user=request.user, reason=reason)
        record_audit(
            actor=request.user,
            action=AuditLog.Action.ARCHIVED,
            obj=instance,
            summary=reason or "Archived",
            request=request,
        )
        return Response(status=status.HTTP_204_NO_CONTENT)

    @action(detail=True, methods=["post"])
    def archive(self, request, pk=None):
        instance = self.get_object()
        reason = request.data.get("reason", "")
        instance.archive(user=request.user, reason=reason)
        record_audit(
            actor=request.user,
            action=AuditLog.Action.ARCHIVED,
            obj=instance,
            summary=reason or "Archived",
            request=request,
        )
        return Response(self.get_serializer(instance).data)

    @action(detail=True, methods=["post"])
    def restore(self, request, pk=None):
        instance = self.get_archived_object(pk)
        instance.restore()
        record_audit(
            actor=request.user,
            action=AuditLog.Action.RESTORED,
            obj=instance,
            summary="Restored",
            request=request,
        )
        return Response(self.get_serializer(instance).data)

    def get_archived_object(self, pk):
        """Restore has to look past the default manager, which hides archived rows."""
        queryset = self.get_queryset().model.all_objects.all()
        obj = queryset.get(pk=pk)
        self.check_object_permissions(self.request, obj)
        return obj

    def get_queryset(self):
        """`?archived=true` surfaces the archive; the default view never shows it."""
        queryset = super().get_queryset()
        archived = self.request.query_params.get("archived", "").lower()
        if archived in {"true", "1"}:
            return queryset.model.all_objects.filter(is_archived=True)
        if archived == "all":
            return queryset.model.all_objects.all()
        return queryset


class FinancialFieldsMixin:
    """
    Strips money fields from responses for roles without `financial:view` (Module 25.8).

    Serializers declare `financial_fields`; this removes them after serialisation so a
    single endpoint serves every role without a second serializer class.
    """

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["can_view_financials"] = can_view_financials(self.request.user)
        return context


class BusinessViewSet(
    AuditedMixin,
    ArchiveMixin,
    FinancialFieldsMixin,
    viewsets.ModelViewSet,
):
    """
    Standard viewset for a business resource.

    Subclasses declare:
        resource = "companies"          # drives the capability check
        queryset, serializer_class
        search_fields, filterset_fields, ordering_fields
    """

    permission_classes = [CapabilityPermission]
    #: Set by subclasses; consumed by `CapabilityPermission`.
    resource: str = ""

    def initial(self, request, *args, **kwargs):
        super().initial(request, *args, **kwargs)
        # DRF authenticates during `initial()`, after the middleware ran — rebind here so
        # `AuthoredModel.save()` attributes the write to the real user.
        bind_current_user(request.user)

    def get_permissions(self):
        from rest_framework.permissions import IsAuthenticated

        return [IsAuthenticated(), *(permission() for permission in self.permission_classes)]


def _serialise(value):
    """JSON-safe representation for audit diffs."""
    if value is None or isinstance(value, (str, int, float, bool)):
        return value
    if isinstance(value, (datetime, date)):
        return value.isoformat()
    if isinstance(value, Decimal):
        return str(value)
    return str(value)
