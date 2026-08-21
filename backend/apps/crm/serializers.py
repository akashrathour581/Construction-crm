"""CRM serializers. Financial fields are stripped for roles without `financial:view`."""

from __future__ import annotations

from django.contrib.auth import get_user_model
from rest_framework import serializers

from apps.accounts.serializers import UserSummarySerializer
from apps.core.serializers import FinancialFieldsSerializerMixin
from apps.directory.models import Company, Contact

from .models import Interaction, Opportunity, Proposal, Task

User = get_user_model()


def _user_field(source: str, required: bool = False):
    return serializers.PrimaryKeyRelatedField(
        source=source,
        queryset=User.objects.filter(is_active=True),
        write_only=True,
        required=required,
        allow_null=not required,
    )


class OpportunitySerializer(FinancialFieldsSerializerMixin, serializers.ModelSerializer):
    company_name = serializers.CharField(source="company.name", read_only=True)
    primary_contact_name = serializers.CharField(
        source="primary_contact.full_name", read_only=True, default=None
    )
    assigned_to = UserSummarySerializer(read_only=True)
    assigned_to_id = _user_field("assigned_to")
    estimator = UserSummarySerializer(read_only=True)
    estimator_id = _user_field("estimator")
    created_by = UserSummarySerializer(read_only=True)
    archived_by = UserSummarySerializer(read_only=True)

    is_open = serializers.BooleanField(read_only=True)
    #: Module 25.1 — an open pursuit with nothing scheduled is a gap the UI must show.
    needs_follow_up = serializers.SerializerMethodField()
    next_follow_up_date = serializers.SerializerMethodField()
    open_task_count = serializers.IntegerField(read_only=True, required=False)

    class Meta:
        model = Opportunity
        fields = (
            "id",
            "name",
            "company",
            "company_name",
            "primary_contact",
            "primary_contact_name",
            "status",
            "priority",
            "estimated_value",
            "proposal_value",
            "bid_due_date",
            "location",
            "assigned_to",
            "assigned_to_id",
            "estimator",
            "estimator_id",
            "notes",
            "outcome_reason",
            "is_open",
            "needs_follow_up",
            "next_follow_up_date",
            "open_task_count",
            "last_interaction_at",
            "is_archived",
            "archived_at",
            "archived_by",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "company_name",
            "primary_contact_name",
            "last_interaction_at",
            "is_archived",
            "archived_at",
            "archived_by",
            "created_by",
            "created_at",
            "updated_at",
        )
        financial_fields = ("estimated_value", "proposal_value")

    def get_needs_follow_up(self, obj: Opportunity) -> bool:
        if not obj.is_open:
            return False
        # Uses the prefetched/annotated count when the viewset supplied one.
        count = getattr(obj, "open_task_count", None)
        if count is not None:
            return count == 0
        return not obj.has_open_follow_up

    def get_next_follow_up_date(self, obj: Opportunity):
        task = obj.next_follow_up
        return task.due_date if task else None

    def validate(self, attrs):
        contact = attrs.get("primary_contact") or getattr(self.instance, "primary_contact", None)
        company = attrs.get("company") or getattr(self.instance, "company", None)
        if contact and company and contact.company_id != company.pk:
            raise serializers.ValidationError(
                {"primary_contact": ["That contact does not belong to the selected company."]}
            )

        status = attrs.get("status", getattr(self.instance, "status", None))
        reason = attrs.get("outcome_reason", getattr(self.instance, "outcome_reason", ""))
        if status in Opportunity.CLOSED_STATUSES and not reason:
            raise serializers.ValidationError(
                {"outcome_reason": ["Record why the pursuit was won, lost or no-bid."]}
            )
        return attrs


class OpportunityOptionSerializer(serializers.ModelSerializer):
    class Meta:
        model = Opportunity
        fields = ("id", "name", "status")


class InteractionSerializer(serializers.ModelSerializer):
    logged_by = UserSummarySerializer(read_only=True)
    company_name = serializers.CharField(source="company.name", read_only=True, default=None)
    contact_name = serializers.CharField(source="contact.full_name", read_only=True, default=None)
    opportunity_name = serializers.CharField(
        source="opportunity.name", read_only=True, default=None
    )
    related_label = serializers.SerializerMethodField()

    class Meta:
        model = Interaction
        fields = (
            "id",
            "interaction_type",
            "subject",
            "notes",
            "occurred_at",
            "logged_by",
            "company",
            "company_name",
            "contact",
            "contact_name",
            "opportunity",
            "opportunity_name",
            "bidder",
            "status_from",
            "status_to",
            "is_system_generated",
            "related_label",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "logged_by",
            "status_from",
            "status_to",
            "is_system_generated",
            "created_at",
            "updated_at",
        )

    def get_related_label(self, obj: Interaction) -> str:
        if obj.opportunity_id:
            return obj.opportunity.name
        if obj.contact_id:
            return obj.contact.full_name
        if obj.company_id:
            return obj.company.name
        return ""

    def validate(self, attrs):
        links = ("company", "contact", "opportunity", "bidder")
        has_link = any(
            attrs.get(field) or getattr(self.instance, f"{field}_id", None) for field in links
        )
        if not has_link:
            raise serializers.ValidationError(
                {"detail": "An interaction must be linked to a company, contact, opportunity or bidder."}
            )
        return attrs

    def create(self, validated_data):
        # Attribution is never client-supplied (Module 25.13).
        validated_data["logged_by"] = self.context["request"].user

        # Logging against an opportunity or contact implies the company, so the entry
        # shows up on the company timeline without the user having to pick it.
        opportunity: Opportunity | None = validated_data.get("opportunity")
        contact: Contact | None = validated_data.get("contact")
        if not validated_data.get("company"):
            if opportunity is not None:
                validated_data["company"] = opportunity.company
            elif contact is not None:
                validated_data["company"] = contact.company

        return super().create(validated_data)


class TaskSerializer(serializers.ModelSerializer):
    assigned_to = UserSummarySerializer(read_only=True)
    assigned_to_id = _user_field("assigned_to", required=True)
    completed_by = UserSummarySerializer(read_only=True)
    created_by = UserSummarySerializer(read_only=True)

    related_label = serializers.CharField(read_only=True)
    is_overdue = serializers.BooleanField(read_only=True)
    is_due_today = serializers.BooleanField(read_only=True)
    company_name = serializers.CharField(source="company.name", read_only=True, default=None)
    opportunity_name = serializers.CharField(
        source="opportunity.name", read_only=True, default=None
    )

    class Meta:
        model = Task
        fields = (
            "id",
            "title",
            "description",
            "task_type",
            "module",
            "assigned_to",
            "assigned_to_id",
            "due_date",
            "due_time",
            "priority",
            "status",
            "company",
            "company_name",
            "contact",
            "opportunity",
            "opportunity_name",
            "bidder",
            "related_label",
            "is_overdue",
            "is_due_today",
            "outcome",
            "completed_at",
            "completed_by",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "related_label",
            "is_overdue",
            "is_due_today",
            "outcome",
            "completed_at",
            "completed_by",
            "created_by",
            "created_at",
            "updated_at",
        )

    def validate(self, attrs):
        bidder = attrs.get("bidder") or getattr(self.instance, "bidder", None)
        # `module` is derived, not trusted: a task on a bidder belongs to Bid Follow-up.
        attrs["module"] = Task.Module.BID_FOLLOW_UP if bidder else Task.Module.CRM
        return attrs


class CompleteTaskSerializer(serializers.Serializer):
    outcome = serializers.CharField(allow_blank=True, required=False, default="")
    #: Chain the next touch in one step so the queue never empties by accident.
    next_due_date = serializers.DateField(required=False, allow_null=True)
    next_due_time = serializers.TimeField(required=False, allow_null=True)
    next_title = serializers.CharField(required=False, allow_blank=True, default="")


class RescheduleTaskSerializer(serializers.Serializer):
    due_date = serializers.DateField()
    due_time = serializers.TimeField(required=False, allow_null=True)
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class ReassignTaskSerializer(serializers.Serializer):
    assigned_to = serializers.PrimaryKeyRelatedField(queryset=User.objects.filter(is_active=True))
    reason = serializers.CharField(required=False, allow_blank=True, default="")


class ProposalSerializer(FinancialFieldsSerializerMixin, serializers.ModelSerializer):
    opportunity_name = serializers.CharField(source="opportunity.name", read_only=True)
    company_name = serializers.CharField(source="opportunity.company.name", read_only=True)
    age_in_days = serializers.IntegerField(read_only=True)
    is_aging = serializers.BooleanField(read_only=True)
    created_by = UserSummarySerializer(read_only=True)

    class Meta:
        model = Proposal
        fields = (
            "id",
            "opportunity",
            "opportunity_name",
            "company_name",
            "amount",
            "sent_date",
            "outcome",
            "decided_on",
            "notes",
            "age_in_days",
            "is_aging",
            "is_archived",
            "created_by",
            "created_at",
            "updated_at",
        )
        read_only_fields = (
            "id",
            "opportunity_name",
            "company_name",
            "age_in_days",
            "is_aging",
            "is_archived",
            "created_by",
            "created_at",
            "updated_at",
        )
        financial_fields = ("amount",)

    def validate(self, attrs):
        outcome = attrs.get("outcome", getattr(self.instance, "outcome", Proposal.Outcome.PENDING))
        if outcome != Proposal.Outcome.PENDING and not attrs.get(
            "decided_on", getattr(self.instance, "decided_on", None)
        ):
            from django.utils import timezone

            attrs["decided_on"] = timezone.localdate()
        return attrs


class TransferToBiddingSerializer(serializers.Serializer):
    """
    Module 7.1 / 25.12 — copies only safe project-level fields into Bid Follow-up.
    Estimate and proposal values are never carried across.
    """

    project_number = serializers.CharField(required=False, allow_blank=True, default="")
    precon_owner = serializers.PrimaryKeyRelatedField(
        queryset=User.objects.filter(is_active=True), required=False, allow_null=True
    )
