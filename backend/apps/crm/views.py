from __future__ import annotations

from datetime import timedelta

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import status as http_status
from rest_framework.decorators import action
from rest_framework.exceptions import PermissionDenied, ValidationError
from rest_framework.response import Response

from apps.core.mixins import BusinessViewSet
from apps.core.models import AuditLog, record_audit
from apps.core.permissions import can_view_confidential, can_view_team

from .models import Interaction, Opportunity, Proposal, Task
from .serializers import (
    CompleteTaskSerializer,
    InteractionSerializer,
    OpportunityOptionSerializer,
    OpportunitySerializer,
    ProposalSerializer,
    ReassignTaskSerializer,
    RescheduleTaskSerializer,
    TaskSerializer,
    TransferToBiddingSerializer,
)


class OpportunityViewSet(BusinessViewSet):
    resource = "opportunities"
    serializer_class = OpportunitySerializer
    search_fields = ["name", "company__name", "location", "notes"]
    filterset_fields = {
        "status": ["exact", "in"],
        "priority": ["exact", "in"],
        "company": ["exact"],
        "assigned_to": ["exact"],
        "estimator": ["exact"],
        "bid_due_date": ["exact", "gte", "lte"],
    }
    ordering_fields = [
        "name",
        "status",
        "priority",
        "bid_due_date",
        "estimated_value",
        "last_interaction_at",
        "created_at",
    ]
    ordering = ["-created_at"]
    audit_label = "opportunity"
    capability_overrides = {"transfer_to_bidding": "projects:create"}

    def get_queryset(self):
        self.queryset = Opportunity.objects.select_related(
            "company", "primary_contact", "assigned_to", "estimator", "created_by", "archived_by"
        ).annotate(
            open_task_count=Count("tasks", filter=Q(tasks__status=Task.Status.OPEN), distinct=True)
        )
        queryset = super().get_queryset()

        # Module 2.1 — the CRM home needs "open pursuits with nothing scheduled".
        if self.request.query_params.get("needs_follow_up") in {"true", "1"}:
            queryset = queryset.filter(
                status__in=Opportunity.OPEN_STATUSES, open_task_count=0
            )
        if self.request.query_params.get("open") in {"true", "1"}:
            queryset = queryset.filter(status__in=Opportunity.OPEN_STATUSES)

        return queryset

    def get_serializer_context(self):
        context = super().get_serializer_context()
        context["can_view_confidential"] = can_view_confidential(self.request.user)
        return context

    @action(detail=False, methods=["get"])
    def options(self, request):
        opportunities = self.filter_queryset(self.get_queryset()).order_by("name")
        return Response(OpportunityOptionSerializer(opportunities, many=True).data)

    @action(detail=True, methods=["post"])
    def change_status(self, request, pk=None):
        """
        Status changes are a first-class action: they write a timeline entry so the
        pursuit history stays complete rather than silently mutating a column.
        """
        opportunity = self.get_object()
        new_status = request.data.get("status")
        if new_status not in Opportunity.Status.values:
            raise ValidationError({"status": ["Unknown status."]})

        reason = request.data.get("outcome_reason", "")
        if new_status in Opportunity.CLOSED_STATUSES and not reason:
            raise ValidationError(
                {"outcome_reason": ["Record why the pursuit was won, lost or no-bid."]}
            )

        previous = opportunity.status
        if previous == new_status:
            return Response(self.get_serializer(opportunity).data)

        opportunity.status = new_status
        if reason:
            opportunity.outcome_reason = reason
        opportunity.save(update_fields=["status", "outcome_reason", "updated_at"])

        Interaction.objects.create(
            interaction_type=Interaction.Type.STATUS_CHANGE,
            subject=f"Status changed from {previous} to {new_status}",
            notes=request.data.get("note", "") or reason,
            logged_by=request.user,
            company=opportunity.company,
            contact=opportunity.primary_contact,
            opportunity=opportunity,
            status_from=previous,
            status_to=new_status,
            is_system_generated=True,
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.STATUS_CHANGED,
            obj=opportunity,
            summary=f"{previous} → {new_status}",
            changes={"status": {"from": previous, "to": new_status}},
            request=request,
        )
        return Response(self.get_serializer(opportunity).data)

    @action(detail=True, methods=["post"])
    def transfer_to_bidding(self, request, pk=None):
        """
        Module 7.1 — start a Bid Follow-up project from a pursuit.

        Only safe project-level fields cross the boundary: name, client, location and bid
        due date. Estimate and proposal values stay in the CRM (Module 25.12), so a
        coordinator without `financial:view` cannot read them via the bidding module.
        """
        from apps.bidding.models import BiddingProject

        opportunity = self.get_object()
        if hasattr(opportunity, "bidding_project") and opportunity.bidding_project:
            raise ValidationError(
                {"detail": "This opportunity has already been transferred to Bid Follow-up."}
            )

        serializer = TransferToBiddingSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        project = BiddingProject.objects.create(
            name=opportunity.name,
            project_number=serializer.validated_data.get("project_number", ""),
            client=opportunity.company,
            location=opportunity.location,
            bid_due_date=opportunity.bid_due_date,
            precon_owner=serializer.validated_data.get("precon_owner") or request.user,
            source_opportunity=opportunity,
        )

        record_audit(
            actor=request.user,
            action=AuditLog.Action.TRANSFERRED,
            obj=project,
            summary=f"Transferred from opportunity {opportunity.name}",
            changes={"copied_fields": ["name", "client", "location", "bid_due_date"]},
            request=request,
        )

        from apps.bidding.serializers import BiddingProjectSerializer

        return Response(
            BiddingProjectSerializer(project, context=self.get_serializer_context()).data,
            status=http_status.HTTP_201_CREATED,
        )


class InteractionViewSet(BusinessViewSet):
    """
    The CRM timeline (Module 2.4). Filtering by `?company=`/`?opportunity=`/`?contact=`
    is what lets one timeline component serve every detail page.
    """

    resource = "interactions"
    serializer_class = InteractionSerializer
    search_fields = ["subject", "notes"]
    filterset_fields = {
        "interaction_type": ["exact", "in"],
        "company": ["exact"],
        "contact": ["exact"],
        "opportunity": ["exact"],
        "bidder": ["exact"],
        "logged_by": ["exact"],
        "occurred_at": ["gte", "lte"],
    }
    ordering_fields = ["occurred_at", "interaction_type", "created_at"]
    ordering = ["-occurred_at"]
    audit_label = "interaction"

    def get_queryset(self):
        self.queryset = Interaction.objects.select_related(
            "logged_by", "company", "contact", "opportunity"
        )
        return super().get_queryset()

    def perform_update(self, serializer):
        if serializer.instance.is_system_generated:
            raise PermissionDenied("System-generated timeline entries cannot be edited.")
        return super().perform_update(serializer)


class TaskViewSet(BusinessViewSet):
    """
    The unified task centre (Modules 3 and 4).

    Defaults to the caller's own queue. `?scope=team` widens it, but only for roles with
    team visibility — an estimator cannot read a colleague's workload by guessing a URL.
    """

    resource = "tasks"
    serializer_class = TaskSerializer
    search_fields = ["title", "description", "company__name", "opportunity__name"]
    filterset_fields = {
        "status": ["exact", "in"],
        "priority": ["exact", "in"],
        "task_type": ["exact", "in"],
        "module": ["exact"],
        "assigned_to": ["exact"],
        "company": ["exact"],
        "opportunity": ["exact"],
        "bidder": ["exact"],
        "due_date": ["exact", "gte", "lte"],
    }
    ordering_fields = ["due_date", "due_time", "priority", "status", "created_at"]
    ordering = ["due_date", "due_time"]
    audit_label = "task"

    def get_queryset(self):
        self.queryset = Task.objects.select_related(
            "assigned_to", "company", "contact", "opportunity", "bidder", "completed_by"
        )
        queryset = super().get_queryset()

        scope = self.request.query_params.get("scope", "mine")
        if scope == "team":
            if not can_view_team(self.request.user):
                raise PermissionDenied("Your role cannot view the team's task queue.")
        elif scope == "all":
            # Explicit opt-in used by record detail pages, which show every task on a
            # record regardless of who owns it.
            pass
        else:
            queryset = queryset.filter(assigned_to=self.request.user)

        bucket = self.request.query_params.get("bucket")
        if bucket:
            queryset = self._apply_bucket(queryset, bucket)

        return queryset

    @staticmethod
    def _apply_bucket(queryset, bucket: str):
        today = timezone.localdate()
        if bucket == "overdue":
            return queryset.filter(status=Task.Status.OPEN, due_date__lt=today)
        if bucket == "today":
            return queryset.filter(status=Task.Status.OPEN, due_date=today)
        if bucket == "upcoming":
            return queryset.filter(
                status=Task.Status.OPEN, due_date__gt=today, due_date__lte=today + timedelta(days=7)
            )
        if bucket == "open":
            return queryset.filter(status=Task.Status.OPEN)
        if bucket == "completed":
            return queryset.filter(status=Task.Status.COMPLETED)
        return queryset

    @action(detail=False, methods=["get"])
    def counts(self, request):
        """Badge counts for the task tabs and the sidebar."""
        base = self.get_queryset()
        today = timezone.localdate()
        return Response(
            {
                "overdue": base.filter(status=Task.Status.OPEN, due_date__lt=today).count(),
                "today": base.filter(status=Task.Status.OPEN, due_date=today).count(),
                "upcoming": base.filter(
                    status=Task.Status.OPEN,
                    due_date__gt=today,
                    due_date__lte=today + timedelta(days=7),
                ).count(),
                "open": base.filter(status=Task.Status.OPEN).count(),
                "completed": base.filter(status=Task.Status.COMPLETED).count(),
            }
        )

    @action(detail=True, methods=["post"])
    def complete(self, request, pk=None):
        task = self.get_object()
        serializer = CompleteTaskSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        if task.status == Task.Status.COMPLETED:
            raise ValidationError({"detail": "This task is already complete."})

        task.complete(user=request.user, outcome=serializer.validated_data["outcome"])
        record_audit(
            actor=request.user,
            action=AuditLog.Action.COMPLETED,
            obj=task,
            summary=serializer.validated_data["outcome"] or "Completed",
            request=request,
        )

        # Optionally chain the next touch so the chase does not stop here.
        next_due = serializer.validated_data.get("next_due_date")
        if next_due:
            Task.objects.create(
                title=serializer.validated_data.get("next_title") or task.title,
                description=task.description,
                task_type=task.task_type,
                module=task.module,
                assigned_to=task.assigned_to,
                due_date=next_due,
                due_time=serializer.validated_data.get("next_due_time"),
                priority=task.priority,
                company=task.company,
                contact=task.contact,
                opportunity=task.opportunity,
                bidder=task.bidder,
            )

        return Response(self.get_serializer(task).data)

    @action(detail=True, methods=["post"])
    def reschedule(self, request, pk=None):
        task = self.get_object()
        serializer = RescheduleTaskSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        previous = task.due_date
        task.due_date = serializer.validated_data["due_date"]
        task.due_time = serializer.validated_data.get("due_time")
        task.save(update_fields=["due_date", "due_time", "updated_at"])

        record_audit(
            actor=request.user,
            action=AuditLog.Action.UPDATED,
            obj=task,
            summary=f"Rescheduled from {previous} to {task.due_date}",
            changes={"due_date": {"from": str(previous), "to": str(task.due_date)}},
            request=request,
        )
        return Response(self.get_serializer(task).data)

    @action(detail=True, methods=["post"])
    def reassign(self, request, pk=None):
        task = self.get_object()
        serializer = ReassignTaskSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        previous = task.assigned_to
        task.assigned_to = serializer.validated_data["assigned_to"]
        task.save(update_fields=["assigned_to", "updated_at"])

        record_audit(
            actor=request.user,
            action=AuditLog.Action.UPDATED,
            obj=task,
            summary=f"Reassigned from {previous} to {task.assigned_to}",
            changes={"assigned_to": {"from": str(previous), "to": str(task.assigned_to)}},
            request=request,
        )
        return Response(self.get_serializer(task).data)


class ProposalViewSet(BusinessViewSet):
    resource = "proposals"
    serializer_class = ProposalSerializer
    search_fields = ["opportunity__name", "opportunity__company__name", "notes"]
    filterset_fields = {
        "outcome": ["exact", "in"],
        "opportunity": ["exact"],
        "sent_date": ["exact", "gte", "lte"],
    }
    ordering_fields = ["sent_date", "amount", "outcome", "created_at"]
    ordering = ["-sent_date"]
    audit_label = "proposal"

    def get_queryset(self):
        from django.conf import settings

        self.queryset = Proposal.objects.select_related(
            "opportunity", "opportunity__company", "created_by"
        )
        queryset = super().get_queryset()

        # Module 25.2 — pending and past the aging threshold.
        if self.request.query_params.get("aging") in {"true", "1"}:
            cutoff = timezone.localdate() - timedelta(days=settings.PROPOSAL_AGING_DAYS)
            queryset = queryset.filter(outcome=Proposal.Outcome.PENDING, sent_date__lte=cutoff)

        return queryset

    def perform_create(self, serializer):
        proposal = super().perform_create(serializer)
        # Sending a proposal is a business event worth putting on the timeline.
        Interaction.objects.create(
            interaction_type=Interaction.Type.PROPOSAL_SENT,
            subject=f"Proposal sent — {proposal.opportunity.name}",
            notes=proposal.notes,
            occurred_at=timezone.now(),
            logged_by=self.request.user,
            company=proposal.opportunity.company,
            opportunity=proposal.opportunity,
            is_system_generated=True,
        )
        return proposal
