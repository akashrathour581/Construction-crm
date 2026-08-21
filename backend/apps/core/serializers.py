"""Serializer building blocks shared by the business apps."""

from __future__ import annotations

from rest_framework import serializers


class UserSummarySerializer(serializers.Serializer):
    """Compact user shape embedded in every record (owner, assignee, activity author)."""

    id = serializers.CharField(read_only=True)
    full_name = serializers.CharField(read_only=True)
    avatar_url = serializers.CharField(read_only=True, allow_null=True)
    role = serializers.CharField(read_only=True)


class AuditFieldsSerializer(serializers.ModelSerializer):
    """
    Adds the read-only audit and archive fields every business record carries.

    Inherit from this rather than repeating the same eight fields on twelve serializers.
    """

    created_by = UserSummarySerializer(read_only=True)
    updated_by = UserSummarySerializer(read_only=True)
    archived_by = UserSummarySerializer(read_only=True)

    class Meta:
        abstract = True
        read_only_fields = (
            "created_at",
            "updated_at",
            "created_by",
            "updated_by",
            "is_archived",
            "archived_at",
            "archived_by",
            "archive_reason",
        )


class FinancialFieldsSerializerMixin:
    """
    Removes money fields from the payload when the caller lacks `financial:view`.

    Declare the fields on the serializer:

        class Meta:
            financial_fields = ("estimated_value", "proposal_value")

    The check uses the context flag set by `FinancialFieldsMixin` on the viewset, so a
    serializer used outside a request defaults to hiding them.
    """

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get("can_view_financials", False):
            return data

        for field in getattr(self.Meta, "financial_fields", ()):
            data.pop(field, None)
        return data


class ConfidentialFieldsSerializerMixin:
    """Same idea as the financial mixin, for notes and terms marked confidential."""

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if self.context.get("can_view_confidential", False):
            return data

        for field in getattr(self.Meta, "confidential_fields", ()):
            data.pop(field, None)
        return data
