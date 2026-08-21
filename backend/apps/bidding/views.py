from __future__ import annotations

from django.db.models import Count, Q
from django.utils import timezone
from rest_framework import viewsets
from rest_framework.decorators import action
from rest_framework.exceptions import ValidationError
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response

from apps.core.mixins import BusinessViewSet
from apps.core.models import AuditLog, record_audit
from apps.core.pagination import LargePagination
from apps.crm.models import Task

from .models import Bidder, BidderActivity, BiddingProject, DeclineReason, Package, suggest_status
from .serializers import (
    BidderActivitySerializer,
    BidderSerializer,
    BiddingProjectSerializer,
    CallQueueEntrySerializer,
    DeclineBidderSerializer,
    DeclineReasonSerializer,
    LogBidderActivitySerializer,
    MarkBidExpectedSerializer,
    MarkBidReceivedSerializer,
    PackageSerializer,
)


class DeclineReasonViewSet(viewsets.ReadOnlyModelViewSet):
    queryset = DeclineReason.objects.filter(is_active=True)
    serializer_class = DeclineReasonSerializer
    permission_classes = [IsAuthenticated]
    pagination_class = LargePagination
    ordering = ["sort_order", "name"]


class BiddingProjectViewSet(BusinessViewSet):
    resource = "projects"
    serializer_class = BiddingProjectSerializer
    search_fields = ["name", "project_number", "client__name", "location"]
    filterset_fields = {
        "status": ["exact", "in"],
        "client": ["exact"],
        "precon_owner": ["exact"],
        "bid_due_date": ["exact", "gte", "lte"],
    }
    ordering_fields = ["name", "project_number", "bid_due_date", "status", "created_at"]
    ordering = ["-bid_due_date"]
    audit_label = "project"

    def get_queryset(self):
        self.queryset = BiddingProject.objects.select_related(
            "client", "precon_owner", "created_by"
        ).annotate(
            package_count=Count("packages", filter=Q(packages__is_archived=False), distinct=True),
            bidder_count=Count(
                "packages__bidders", filter=Q(packages__bidders__is_archived=False), distinct=True
            ),
            bids_received=Count(
                "packages__bidders",
                filter=Q(packages__bidders__status=Bidder.Status.BID_RECEIVED),
                distinct=True,
            ),
        )
        return super().get_queryset()


class PackageViewSet(BusinessViewSet):
    resource = "packages"
    serializer_class = PackageSerializer
    search_fields = ["name", "project__name", "trade__name"]
    filterset_fields = {"project": ["exact"], "trade": ["exact"]}
    ordering_fields = ["sort_order", "name", "due_date"]
    ordering = ["sort_order", "name"]
    audit_label = "package"

    def get_queryset(self):
        self.queryset = Package.objects.select_related("project", "trade").annotate(
            bidder_count=Count("bidders", filter=Q(bidders__is_archived=False), distinct=True),
            bids_received=Count(
                "bidders", filter=Q(bidders__status=Bidder.Status.BID_RECEIVED), distinct=True
            ),
        )
        return super().get_queryset()


class BidderViewSet(BusinessViewSet):
    """
    The unit of work in Bid Follow-up. Every status transition writes a timeline entry,
    so the history survives regardless of how the bidder ends up (Module 25.7).
    """

    resource = "bidders"
    serializer_class = BidderSerializer
    search_fields = ["company__name", "contact__first_name", "contact__last_name", "package__name"]
    filterset_fields = {
        "status": ["exact", "in"],
        "package": ["exact"],
        "package__project": ["exact"],
        "company": ["exact"],
        "owner": ["exact"],
    }
    ordering_fields = ["status", "outreach_attempts", "last_interaction_at", "expected_bid_date"]
    ordering = ["company__name"]
    audit_label = "bidder"

    def get_queryset(self):
        self.queryset = Bidder.objects.select_related(
            "company", "contact", "package", "package__project", "owner", "decline_reason"
        ).prefetch_related("tasks")
        return super().get_queryset()

    # ------------------------------------------------------------------ helpers
    def _transition(self, bidder: Bidder, new_status: str, request, note: str = "") -> None:
        """Apply a status change and record it on the bidder timeline."""
        previous = bidder.status
        if previous == new_status:
            return

        bidder.status = new_status
        bidder.save(update_fields=["status", "updated_at"])

        BidderActivity.objects.create(
            bidder=bidder,
            activity_type=BidderActivity.Type.STATUS_CHANGE,
            notes=note or f"Status changed from {previous} to {new_status}",
            logged_by=request.user,
            status_from=previous,
            status_to=new_status,
            is_system_generated=True,
        )
        record_audit(
            actor=request.user,
            action=AuditLog.Action.STATUS_CHANGED,
            obj=bidder,
            summary=f"{previous} → {new_status}",
            changes={"status": {"from": previous, "to": new_status}},
            request=request,
        )

    def _schedule_follow_up(self, bidder: Bidder, due_date, due_time, request) -> None:
        Task.objects.create(
            title=f"Follow up — {bidder.company.name} ({bidder.package.name})",
            task_type=Task.Type.PHONE_CALL,
            module=Task.Module.BID_FOLLOW_UP,
            assigned_to=bidder.owner or request.user,
            due_date=due_date,
            due_time=due_time,
            company=bidder.company,
            contact=bidder.contact,
            bidder=bidder,
        )

    # ------------------------------------------------------------------ actions
    @action(detail=True, methods=["post"])
    def log_activity(self, request, pk=None):
        """
        Module 9 + 8: record an outreach attempt, then move the status the way the
        outcome implies — unless the coordinator says otherwise.
        """
        bidder = self.get_object()
        serializer = LogBidderActivitySerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        data = serializer.validated_data

        activity = BidderActivity.objects.create(
            bidder=bidder,
            activity_type=data["activity_type"],
            outcome=data.get("outcome", ""),
            notes=data.get("notes", ""),
            occurred_at=data.get("occurred_at") or timezone.now(),
            logged_by=request.user,
        )

        suggested = suggest_status(data.get("outcome", "")) if data.get("outcome") else None
        chosen = data.get("status") or (suggested if data.get("apply_suggested_status") else None)

        # Declining needs a reason, so it must go through the dedicated endpoint.
        if chosen == Bidder.Status.DECLINED:
            raise ValidationError(
                {"status": ["Use the decline endpoint so a decline reason is captured."]}
            )
        if chosen == Bidder.Status.BID_RECEIVED:
            raise ValidationError(
                {"status": ["Use the bid-received endpoint so the receipt is recorded."]}
            )

        if chosen:
            self._transition(bidder, chosen, request, note=data.get("notes", ""))

        if data.get("next_follow_up_date"):
            self._schedule_follow_up(
                bidder, data["next_follow_up_date"], data.get("next_follow_up_time"), request
            )

        bidder.refresh_from_db()
        return Response(
            {
                "bidder": self.get_serializer(bidder).data,
                "activity": BidderActivitySerializer(
                    activity, context=self.get_serializer_context()
                ).data,
                "suggested_status": suggested,
                "applied_status": chosen,
            }
        )

    @action(detail=True, methods=["post"])
    def mark_bid_expected(self, request, pk=None):
        """Module 11 — the sub has said they will bid."""
        bidder = self.get_object()
        serializer = MarkBidExpectedSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        bidder.expected_bid_date = serializer.validated_data.get("expected_bid_date")
        bidder.save(update_fields=["expected_bid_date", "updated_at"])
        self._transition(
            bidder,
            Bidder.Status.BID_EXPECTED,
            request,
            note=serializer.validated_data.get("notes", ""),
        )

        bidder.refresh_from_db()
        return Response(self.get_serializer(bidder).data)

    @action(detail=True, methods=["post"])
    def mark_bid_received(self, request, pk=None):
        """
        Module 12 + 25.4 — record the receipt, close the open chase tasks, and keep every
        prior interaction on the timeline.
        """
        bidder = self.get_object()
        serializer = MarkBidReceivedSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        received_at = serializer.validated_data.get("received_at") or timezone.now()
        bidder.bid_received_at = received_at
        bidder.bid_received_by = request.user
        if serializer.validated_data.get("bid_amount") is not None:
            bidder.bid_amount = serializer.validated_data["bid_amount"]
        bidder.save(
            update_fields=["bid_received_at", "bid_received_by", "bid_amount", "updated_at"]
        )

        BidderActivity.objects.create(
            bidder=bidder,
            activity_type=BidderActivity.Type.BID_RECEIVED,
            outcome=BidderActivity.Outcome.BID_RECEIVED,
            notes=serializer.validated_data.get("notes", ""),
            occurred_at=received_at,
            logged_by=request.user,
        )
        self._transition(bidder, Bidder.Status.BID_RECEIVED, request)
        closed = bidder.close_open_follow_ups(request.user, "Bid received.")

        bidder.refresh_from_db()
        return Response(
            {"bidder": self.get_serializer(bidder).data, "follow_ups_closed": closed}
        )

    @action(detail=True, methods=["post"])
    def decline(self, request, pk=None):
        """Module 13 + 25.5/25.6 — a decline must carry a reason and settles the chase."""
        bidder = self.get_object()
        serializer = DeclineBidderSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)

        bidder.decline_reason = serializer.validated_data["decline_reason"]
        bidder.decline_notes = serializer.validated_data.get("decline_notes", "")
        bidder.save(update_fields=["decline_reason", "decline_notes", "updated_at"])

        BidderActivity.objects.create(
            bidder=bidder,
            activity_type=BidderActivity.Type.INTERNAL_NOTE,
            outcome=BidderActivity.Outcome.DECLINED,
            notes=f"Declined: {bidder.decline_reason.name}. {bidder.decline_notes}".strip(),
            logged_by=request.user,
        )
        self._transition(bidder, Bidder.Status.DECLINED, request)
        closed = bidder.close_open_follow_ups(request.user, "Bidder declined.")

        bidder.refresh_from_db()
        return Response(
            {"bidder": self.get_serializer(bidder).data, "follow_ups_closed": closed}
        )

    @action(detail=True, methods=["post"])
    def change_status(self, request, pk=None):
        """Manual override for statuses that have no dedicated workflow."""
        bidder = self.get_object()
        new_status = request.data.get("status")
        if new_status not in Bidder.Status.values:
            raise ValidationError({"status": ["Unknown status."]})
        if new_status in {Bidder.Status.DECLINED, Bidder.Status.BID_RECEIVED}:
            raise ValidationError(
                {"status": ["Use the decline or bid-received endpoint for that status."]}
            )

        self._transition(bidder, new_status, request, note=request.data.get("note", ""))
        bidder.refresh_from_db()
        return Response(self.get_serializer(bidder).data)


class BidderActivityViewSet(BusinessViewSet):
    resource = "bidders"
    serializer_class = BidderActivitySerializer
    search_fields = ["notes", "bidder__company__name"]
    filterset_fields = {
        "bidder": ["exact"],
        "activity_type": ["exact", "in"],
        "outcome": ["exact", "in"],
        "logged_by": ["exact"],
        "occurred_at": ["gte", "lte"],
    }
    ordering_fields = ["occurred_at", "activity_type"]
    ordering = ["-occurred_at"]
    audit_label = "bidder activity"

    def get_queryset(self):
        self.queryset = BidderActivity.objects.select_related(
            "bidder", "bidder__company", "logged_by"
        )
        return super().get_queryset()


class CallQueueView(viewsets.ViewSet):
    """
    Module 10 — who to ring today.

    A bidder appears when it has an open follow-up due today or overdue and has not
    already produced a bid or a decline. The rule lives here rather than in the client so
    every surface agrees on what "in the queue" means.
    """

    permission_classes = [IsAuthenticated]

    def list(self, request):
        today = timezone.localdate()

        tasks = (
            Task.objects.filter(
                status=Task.Status.OPEN,
                bidder__isnull=False,
                due_date__lte=today,
            )
            .exclude(bidder__status__in=Bidder.CLOSED_STATUSES)
            .select_related(
                "bidder",
                "bidder__company",
                "bidder__contact",
                "bidder__package",
                "bidder__package__project",
                "assigned_to",
            )
            .order_by("due_date", "due_time")
        )

        if request.query_params.get("scope", "mine") == "mine":
            tasks = tasks.filter(assigned_to=request.user)
        if project := request.query_params.get("project"):
            tasks = tasks.filter(bidder__package__project_id=project)
        if owner := request.query_params.get("owner"):
            tasks = tasks.filter(assigned_to_id=owner)

        entries = [
            {
                "id": task.bidder.pk,
                "company_name": task.bidder.company.name,
                "contact_name": task.bidder.contact.full_name if task.bidder.contact else None,
                "contact_phone": (task.bidder.contact.phone if task.bidder.contact else "")
                or task.bidder.company.phone,
                "project_name": task.bidder.package.project.name,
                "package_name": task.bidder.package.name,
                "status": task.bidder.status,
                "outreach_attempts": task.bidder.outreach_attempts,
                "due_date": task.due_date,
                "due_time": task.due_time,
                "is_overdue": task.due_date < today,
                "assigned_to": task.assigned_to.full_name if task.assigned_to else None,
                "task_id": task.pk,
            }
            for task in tasks[:200]
        ]

        return Response(
            {"count": len(entries), "results": CallQueueEntrySerializer(entries, many=True).data}
        )
