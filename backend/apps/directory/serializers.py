from __future__ import annotations

from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.accounts.serializers import UserSummarySerializer
from apps.core.serializers import ConfidentialFieldsSerializerMixin

from .models import Company, Contact, Trade

# Safe at import time: serializers are imported from the URLconf, which Django loads
# after the app registry is ready.
User = get_user_model()


class TradeSerializer(serializers.ModelSerializer):
    class Meta:
        model = Trade
        fields = ("id", "name", "slug", "sort_order")


class ContactSummarySerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)

    class Meta:
        model = Contact
        fields = ("id", "full_name", "job_title", "email", "phone", "mobile", "is_primary")


class CompanySerializer(ConfidentialFieldsSerializerMixin, serializers.ModelSerializer):
    owner = UserSummarySerializer(read_only=True)
    owner_id = serializers.PrimaryKeyRelatedField(
        source="owner",
        queryset=User.objects.filter(is_active=True),
        write_only=True,
        required=False,
        allow_null=True,
    )
    trades = TradeSerializer(many=True, read_only=True)
    trade_ids = serializers.PrimaryKeyRelatedField(
        source="trades", queryset=Trade.objects.all(), many=True, write_only=True, required=False
    )
    primary_contact = serializers.SerializerMethodField()
    contact_count = serializers.IntegerField(read_only=True)
    location = serializers.CharField(read_only=True)
    created_by = UserSummarySerializer(read_only=True)
    archived_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = Company
        fields = (
            "id",
            "name",
            "company_type",
            "trades",
            "trade_ids",
            "phone",
            "email",
            "website",
            "address_line1",
            "city",
            "state",
            "postal_code",
            "location",
            "relationship",
            "is_active",
            "owner",
            "owner_id",
            "notes",
            "confidential_notes",
            "prequalified",
            "license_number",
            "insurance_expires_on",
            "primary_contact",
            "contact_count",
            "last_interaction_at",
            "is_archived",
            "archived_at",
            "archived_by",
            "archive_reason",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "last_interaction_at",
            "is_archived",
            "archived_at",
            "archived_by",
            "archive_reason",
            "created_by",
            "created_at",
            "updated_at",
        )
        confidential_fields = ("confidential_notes",)

    def get_primary_contact(self, obj: Company):
        contact = next(
            (item for item in obj.contacts.all() if item.is_primary and not item.is_archived),
            None,
        )
        return ContactSummarySerializer(contact).data if contact else None


class CompanyOptionSerializer(serializers.ModelSerializer):
    """Minimal shape for select inputs."""

    class Meta:
        model = Company
        fields = ("id", "name", "company_type")


class ContactSerializer(serializers.ModelSerializer):
    full_name = serializers.CharField(read_only=True)
    company_name = serializers.CharField(source="company.name", read_only=True)
    owner = UserSummarySerializer(read_only=True)
    owner_id = serializers.PrimaryKeyRelatedField(
        source="owner",
        queryset=User.objects.filter(is_active=True),
        write_only=True,
        required=False,
        allow_null=True,
    )
    created_by = UserSummarySerializer(read_only=True)
    archived_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = Contact
        fields = (
            "id",
            "first_name",
            "last_name",
            "full_name",
            "company",
            "company_name",
            "job_title",
            "email",
            "phone",
            "mobile",
            "is_primary",
            "is_active",
            "notes",
            "owner",
            "owner_id",
            "last_interaction_at",
            "is_archived",
            "archived_at",
            "archived_by",
            "archive_reason",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "full_name",
            "company_name",
            "last_interaction_at",
            "is_archived",
            "archived_at",
            "archived_by",
            "archive_reason",
            "created_by",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        company = attrs.get("company") or getattr(self.instance, "company", None)
        if company is None:
            raise serializers.ValidationError({"company": ["A contact must belong to a company."]})
        return attrs


class DirectoryEntrySerializer(serializers.Serializer):
    """
    Flattened projection over companies and contacts, backing the unified directory
    screen. Read-only by design — writes go to the underlying resource.
    """

    id = serializers.CharField()
    record_id = serializers.CharField()
    kind = serializers.CharField()
    name = serializers.CharField()
    subtitle = serializers.CharField()
    organisation = serializers.CharField(allow_null=True)
    email = serializers.CharField(allow_blank=True)
    phone = serializers.CharField(allow_blank=True)
    location = serializers.CharField(allow_blank=True)
    tags = serializers.ListField(child=serializers.CharField())
    status = serializers.CharField()
    href = serializers.CharField()
    last_interaction_at = serializers.DateTimeField(allow_null=True)
