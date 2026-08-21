from __future__ import annotations

from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.accounts.serializers import UserSummarySerializer
from apps.core.serializers import FinancialFieldsSerializerMixin

from .models import Bidder, BidderActivity, BiddingProject, DeclineReason, Package, suggest_status

User = get_user_model()


class DeclineReasonSerializer(serializers.ModelSerializer):
    class Meta:
        model = DeclineReason
        fields = ("id", "name", "sort_order")


class BiddingProjectSerializer(serializers.ModelSerializer):
    client_name = serializers.CharField(source="client.name", read_only=True, default=None)
    precon_owner = UserSummarySerializer(read_only=True)
    precon_owner_id = serializers.PrimaryKeyRelatedField(
        source="precon_owner",
        queryset=User.objects.filter(is_active=True),
        write_only=True,
        required=False,
        allow_null=True,
    )
    created_by = UserSummarySerializer(read_only=True)

    package_count = serializers.IntegerField(read_only=True, required=False)
    bidder_count = serializers.IntegerField(read_only=True, required=False)
    bids_received = serializers.IntegerField(read_only=True, required=False)
    transferred_from_crm = serializers.SerializerMethodField()

    class Meta:
        model = BiddingProject
        fields = (
            "id",
            "name",
            "project_number",
            "client",
            "client_name",
            "location",
            "bid_due_date",
            "status",
            "precon_owner",
            "precon_owner_id",
            "notes",
            "package_count",
            "bidder_count",
            "bids_received",
            "transferred_from_crm",
            "is_archived",
            "archived_at",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "client_name",
            "is_archived",
            "archived_at",
            "created_by",
            "created_at",
            "updated_at",
        )

    def get_transferred_from_crm(self, obj: BiddingProject) -> bool:
        # Deliberately a boolean, not the opportunity: Bid Follow-up users must not learn
        # the CRM's estimate through this field (Module 25.12).
        return obj.source_opportunity_id is not None


class PackageSerializer(serializers.ModelSerializer):
    project_name = serializers.CharField(source="project.name", read_only=True)
    trade_name = serializers.CharField(source="trade.name", read_only=True, default=None)
    bidder_count = serializers.IntegerField(read_only=True, required=False)
    bids_received = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Package
        fields = (
            "id",
            "project",
            "project_name",
            "name",
            "trade",
            "trade_name",
            "scope_notes",
            "due_date",
            "sort_order",
            "bidder_count",
            "bids_received",
            "is_archived",
            "created_at",
            "updated_at",
        )
        read_only_fields = ("id", "project_name", "trade_name", "is_archived", "created_at", "updated_at")


class BidderSerializer(FinancialFieldsSerializerMixin, serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    contact_name = serializers.CharField(source="contact.full_name", read_only=True, default=None)
    contact_phone = serializers.CharField(source="contact.phone", read_only=True, default=None)
    contact_email = serializers.CharField(source="contact.email", read_only=True, default=None)
    package_name = serializers.CharField(source="package.name", read_only=True)
    project_id = serializers.IntegerField(source="package.project_id", read_only=True)
    project_name = serializers.CharField(source="package.project.name", read_only=True)
    owner = UserSummarySerializer(read_only=True)
    owner_id = serializers.PrimaryKeyRelatedField(
        source="owner",
        queryset=User.objects.filter(is_active=True),
        write_only=True,
        required=False,
        allow_null=True,
    )
    decline_reason_name = serializers.CharField(
        source="decline_reason.name", read_only=True, default=None
    )
    next_follow_up_date = serializers.SerializerMethodField()
    next_follow_up_time = serializers.SerializerMethodField()
    is_closed = serializers.BooleanField(read_only=True)

    class Meta:
        model = Bidder
        fields = (
            "id",
            "package",
            "package_name",
            "project_id",
            "project_name",
            "company",
            "company_name",
            "contact",
            "contact_name",
            "contact_phone",
            "contact_email",
            "status",
            "owner",
            "owner_id",
            "outreach_attempts",
            "last_interaction_at",
            "expected_bid_date",
            "bid_received_at",
            "bid_amount",
            "decline_reason",
            "decline_reason_name",
            "decline_notes",
            "notes",
            "next_follow_up_date",
            "next_follow_up_time",
            "is_closed",
            "is_archived",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "outreach_attempts",
            "last_interaction_at",
            "bid_received_at",
            "is_closed",
            "is_archived",
            "created_at",
            "updated_at",
        )
        #: A quoted number is commercially sensitive.
        financial_fields = ("bid_amount",)

    def get_next_follow_up_date(self, obj: Bidder):
        task = obj.next_follow_up
        return task.due_date if task else None

    def get_next_follow_up_time(self, obj: Bidder):
        task = obj.next_follow_up
        return task.due_time if task else None

    def validate(self, attrs):
        package = attrs.get("package") or getattr(self.instance, "package", None)
        contact = attrs.get("contact") or getattr(self.instance, "contact", None)
        company = attrs.get("company") or getattr(self.instance, "company", None)

        if contact and company and contact.company_id != company.pk:
            raise serializers.ValidationError(
                {"contact": ["That contact does not work for the selected company."]}
            )
        if package is None:
            raise serializers.ValidationError({"package": ["A bidder must belong to a package."]})
        return attrs


class BidderActivitySerializer(serializers.ModelSerializer):
    logged_by = UserSummarySerializer(read_only=True)
    bidder_label = serializers.CharField(source="bidder.__str__", read_only=True)
    #: What the status workflow would move this bidder to (Module 8). Advisory only.
    suggested_status = serializers.SerializerMethodField()

    class Meta:
        model = BidderActivity
        fields = (
            "id",
            "bidder",
            "bidder_label",
            "activity_type",
            "outcome",
            "notes",
            "occurred_at",
            "logged_by",
            "status_from",
            "status_to",
            "is_system_generated",
            "suggested_status",
            "created_at",
        )
        read_only_fields = (
            "id",
            "bidder_label",
            "logged_by",
            "status_from",
            "status_to",
            "is_system_generated",
            "created_at",
        )

    def get_suggested_status(self, obj: BidderActivity) -> str | None:
        return suggest_status(obj.outcome) if obj.outcome else None

    def create(self, validated_data):
        validated_data["logged_by"] = self.context["request"].user
        return super().create(validated_data)


class LogBidderActivitySerializer(serializers.Serializer):
    """
    Log an outreach attempt and, in the same call, apply the status it implies.

    The suggestion is computed server-side so every client gets the same workflow, and
    `apply_suggested_status=False` lets the coordinator override it (Module 8).
    """

    activity_type = serializers.ChoiceField(choices=BidderActivity.Type.choices)
    outcome = serializers.ChoiceField(
        choices=BidderActivity.Outcome.choices, required=False, allow_blank=True, default=""
    )
    notes = serializers.CharField(required=False, allow_blank=True, default="")
    occurred_at = serializers.DateTimeField(required=False)

    apply_suggested_status = serializers.BooleanField(required=False, default=True)
    #: Explicit override; wins over the suggestion when supplied.
    status = serializers.ChoiceField(choices=Bidder.Status.choices, required=False)

    # Optionally schedule the next chase in the same step.
    next_follow_up_date = serializers.DateField(required=False, allow_null=True)
    next_follow_up_time = serializers.TimeField(required=False, allow_null=True)


class MarkBidExpectedSerializer(serializers.Serializer):
    expected_bid_date = serializers.DateField(required=False, allow_null=True)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class MarkBidReceivedSerializer(serializers.Serializer):
    bid_amount = serializers.DecimalField(
        max_digits=14, decimal_places=2, required=False, allow_null=True
    )
    received_at = serializers.DateTimeField(required=False)
    notes = serializers.CharField(required=False, allow_blank=True, default="")


class DeclineBidderSerializer(serializers.Serializer):
    #: Required — Module 25.6 says a decline must capture why.
    decline_reason = serializers.PrimaryKeyRelatedField(
        queryset=DeclineReason.objects.filter(is_active=True)
    )
    decline_notes = serializers.CharField(required=False, allow_blank=True, default="")


class CallQueueEntrySerializer(serializers.Serializer):
    """Read-only projection for the Call Queue (Module 10)."""

    id = serializers.IntegerField()
    company_name = serializers.CharField()
    contact_name = serializers.CharField(allow_null=True)
    contact_phone = serializers.CharField(allow_blank=True)
    project_name = serializers.CharField()
    package_name = serializers.CharField()
    status = serializers.CharField()
    outreach_attempts = serializers.IntegerField()
    due_date = serializers.DateField()
    due_time = serializers.TimeField(allow_null=True)
    is_overdue = serializers.BooleanField()
    assigned_to = serializers.CharField(allow_null=True)
    task_id = serializers.IntegerField()
