"""
Aggregate read-only endpoints: the dashboard, CRM home and both report screens
(Modules 1, 2.1, 6 and 14).

Two rules run through all of them:

* **Scope.** Personal panels are the caller's own work. Team-wide figures are only
  returned to roles with team visibility.
* **Money.** Any figure derived from an amount is omitted entirely for roles without
  `financial:view` — the key is absent, not zeroed, so a client cannot infer anything
  from its presence.
"""

from __future__ import annotations

from datetime import timedelta

from django.conf import settings
from django.db.models import Avg, Count, Q, Sum
from django.utils import timezone
from rest_framework.permissions import IsAuthenticated
from rest_framework.response import Response
from rest_framework.views import APIView

from apps.bidding.models import Bidder, BidderActivity, BiddingProject
from apps.core.permissions import RequiresCapability, can_view_financials, can_view_team
from apps.crm.models import Interaction, Opportunity, Proposal, Task
from apps.directory.models import Company


def _serialise_task(task: Task) -> dict:
    return {
        "id": task.pk,
        "title": task.title,
        "task_type": task.task_type,
        "module": task.module,
        "due_date": task.due_date,
        "due_time": task.due_time,
        "priority": task.priority,
        "status": task.status,
        "related_label": task.related_label,
        "assigned_to": task.assigned_to.full_name if task.assigned_to else None,
        "is_overdue": task.is_overdue,
    }


def _task_link(task: Task) -> str:
    if task.bidder_id:
        return f"/bidders/{task.bidder_id}"
    if task.opportunity_id:
        return f"/opportunities/{task.opportunity_id}"
    if task.company_id:
        return f"/companies/{task.company_id}"
    return "/tasks"


class DashboardView(APIView):
    """Module 1 — the company tools dashboard, scoped to the signed-in user."""

    permission_classes = [IsAuthenticated]

    def get(self, request):
        user = request.user
        today = timezone.localdate()
        week_ahead = today + timedelta(days=7)

        mine = Task.objects.filter(assigned_to=user, status=Task.Status.OPEN).select_related(
            "company", "opportunity", "bidder", "bidder__company", "assigned_to"
        )
        overdue = mine.filter(due_date__lt=today)
        due_today = mine.filter(due_date=today)
        upcoming = mine.filter(due_date__gt=today, due_date__lte=week_ahead)

        # "My work today" is the union of what is due now and what is already late —
        # the list a user actually works from in the morning.
        work_today = list(overdue[:25]) + list(due_today[:25])

        payload = {
            "counts": {
                "my_overdue": overdue.count(),
                "due_today": due_today.count(),
                "upcoming": upcoming.count(),
                "open_assigned_items": mine.count(),
                "call_queue": self._call_queue_count(user),
            },
            "my_work_today": [
                {**_serialise_task(task), "link": _task_link(task)} for task in work_today
            ],
            "overdue": [_serialise_task(task) for task in overdue[:10]],
            "upcoming": [_serialise_task(task) for task in upcoming[:10]],
            "open_opportunities": Opportunity.objects.filter(
                assigned_to=user, status__in=Opportunity.OPEN_STATUSES
            ).count(),
        }

        if can_view_team(user):
            payload["recent_team_activity"] = self._recent_team_activity()
            payload["team"] = {
                "overdue_tasks": Task.objects.filter(
                    status=Task.Status.OPEN, due_date__lt=today
                ).count(),
                "open_tasks": Task.objects.filter(status=Task.Status.OPEN).count(),
            }
        else:
            # Individual contributors still see their own recent history.
            payload["recent_team_activity"] = self._recent_team_activity(user=user)

        return Response(payload)

    @staticmethod
    def _call_queue_count(user) -> int:
        today = timezone.localdate()
        return (
            Task.objects.filter(
                assigned_to=user,
                status=Task.Status.OPEN,
                bidder__isnull=False,
                due_date__lte=today,
            )
            .exclude(bidder__status__in=Bidder.CLOSED_STATUSES)
            .count()
        )

    @staticmethod
    def _recent_team_activity(user=None, limit: int = 15) -> list[dict]:
        interactions = Interaction.objects.select_related(
            "logged_by", "company", "opportunity"
        ).order_by("-occurred_at")
        if user is not None:
            interactions = interactions.filter(logged_by=user)

        return [
            {
                "id": entry.pk,
                "kind": "interaction",
                "type": entry.interaction_type,
                "subject": entry.subject,
                "user": entry.logged_by.full_name if entry.logged_by else "System",
                "occurred_at": entry.occurred_at,
                "related_label": (
                    entry.opportunity.name
                    if entry.opportunity_id
                    else (entry.company.name if entry.company_id else "")
                ),
                "link": (
                    f"/opportunities/{entry.opportunity_id}"
                    if entry.opportunity_id
                    else (f"/companies/{entry.company_id}" if entry.company_id else "")
                ),
            }
            for entry in interactions[:limit]
        ]


class CrmHomeView(APIView):
    """Module 2.1 — the CRM landing figures."""

    permission_classes = [IsAuthenticated, RequiresCapability.of("opportunities:view")]

    def get(self, request):
        user = request.user
        today = timezone.localdate()
        aging_cutoff = today - timedelta(days=settings.PROPOSAL_AGING_DAYS)

        open_opportunities = Opportunity.objects.filter(status__in=Opportunity.OPEN_STATUSES)
        without_follow_up = open_opportunities.annotate(
            open_tasks=Count("tasks", filter=Q(tasks__status=Task.Status.OPEN))
        ).filter(open_tasks=0)

        pending_proposals = Proposal.objects.filter(outcome=Proposal.Outcome.PENDING)
        aging_proposals = pending_proposals.filter(sent_date__lte=aging_cutoff)

        payload = {
            "active_bids": open_opportunities.count(),
            "pending_proposals": pending_proposals.count(),
            "aging_proposals": aging_proposals.count(),
            "aging_threshold_days": settings.PROPOSAL_AGING_DAYS,
            "bids_without_follow_up": without_follow_up.count(),
            "team_overdue_tasks": (
                Task.objects.filter(status=Task.Status.OPEN, due_date__lt=today).count()
                if can_view_team(user)
                else Task.objects.filter(
                    assigned_to=user, status=Task.Status.OPEN, due_date__lt=today
                ).count()
            ),
            "opportunities_without_follow_up": [
                {
                    "id": item.pk,
                    "name": item.name,
                    "company_name": item.company.name,
                    "status": item.status,
                    "bid_due_date": item.bid_due_date,
                    "last_interaction_at": item.last_interaction_at,
                }
                for item in without_follow_up.select_related("company")[:10]
            ],
            "recent_communications": DashboardView._recent_team_activity(limit=10),
        }

        # Module 25.8 — pipeline value is money.
        if can_view_financials(user):
            payload["open_pipeline_value"] = open_opportunities.aggregate(
                total=Sum("estimated_value")
            )["total"] or 0
            payload["aging_proposal_value"] = aging_proposals.aggregate(total=Sum("amount"))[
                "total"
            ] or 0

        return Response(payload)


class CrmReportsView(APIView):
    """Module 6 — CRM reporting, including the Going Cold list."""

    permission_classes = [IsAuthenticated, RequiresCapability.of("reports:view")]

    def get(self, request):
        user = request.user
        today = timezone.localdate()
        going_cold_days = int(
            request.query_params.get("going_cold_days", settings.GOING_COLD_DAYS)
        )
        cold_cutoff = timezone.now() - timedelta(days=going_cold_days)

        by_status = (
            Opportunity.objects.values("status")
            .annotate(count=Count("id"))
            .order_by("status")
        )
        status_rows = {row["status"]: row["count"] for row in by_status}

        won = Opportunity.objects.filter(status=Opportunity.Status.WON).count()
        lost = Opportunity.objects.filter(
            status__in=[Opportunity.Status.LOST, Opportunity.Status.NO_BID]
        ).count()
        decided = won + lost

        going_cold = (
            Company.objects.filter(
                Q(last_interaction_at__lt=cold_cutoff) | Q(last_interaction_at__isnull=True),
                is_active=True,
                company_type__in=[
                    Company.Type.CLIENT,
                    Company.Type.OWNER_DEVELOPER,
                    Company.Type.GENERAL_CONTRACTOR,
                ],
            )
            .select_related("owner")
            .order_by("last_interaction_at")[:25]
        )

        payload = {
            "pipeline_by_status": [
                {"status": status, "count": status_rows.get(status, 0)}
                for status in Opportunity.Status.values
            ],
            "opportunity_counts": {
                "total": Opportunity.objects.count(),
                "open": Opportunity.objects.filter(status__in=Opportunity.OPEN_STATUSES).count(),
                "won": won,
                "lost": lost,
            },
            "win_loss": {
                "won": won,
                "lost": lost,
                "win_rate_percent": round(won / decided * 100) if decided else None,
            },
            "proposal_counts": {
                "total": Proposal.objects.count(),
                "pending": Proposal.objects.filter(outcome=Proposal.Outcome.PENDING).count(),
                "won": Proposal.objects.filter(outcome=Proposal.Outcome.WON).count(),
                "lost": Proposal.objects.filter(outcome=Proposal.Outcome.LOST).count(),
                "aging": Proposal.objects.filter(
                    outcome=Proposal.Outcome.PENDING,
                    sent_date__lte=today - timedelta(days=settings.PROPOSAL_AGING_DAYS),
                ).count(),
            },
            "opportunities_without_follow_up": Opportunity.objects.filter(
                status__in=Opportunity.OPEN_STATUSES
            )
            .annotate(open_tasks=Count("tasks", filter=Q(tasks__status=Task.Status.OPEN)))
            .filter(open_tasks=0)
            .count(),
            "going_cold_days": going_cold_days,
            "going_cold": [
                {
                    "id": company.pk,
                    "name": company.name,
                    "company_type": company.company_type,
                    "owner": company.owner.full_name if company.owner else None,
                    "last_interaction_at": company.last_interaction_at,
                    "days_since_contact": (
                        (timezone.now() - company.last_interaction_at).days
                        if company.last_interaction_at
                        else None
                    ),
                }
                for company in going_cold
            ],
            "activity_by_team_member": self._activity_by_person(request),
        }

        if can_view_financials(user):
            payload["pipeline_value_by_status"] = [
                {
                    "status": row["status"],
                    "value": row["total"] or 0,
                }
                for row in Opportunity.objects.values("status").annotate(
                    total=Sum("estimated_value")
                )
            ]
            payload["won_value"] = Opportunity.objects.filter(
                status=Opportunity.Status.WON
            ).aggregate(total=Sum("estimated_value"))["total"] or 0

        return Response(payload)

    @staticmethod
    def _activity_by_person(request) -> list[dict]:
        days = int(request.query_params.get("activity_days", 30))
        since = timezone.now() - timedelta(days=days)

        rows = (
            Interaction.objects.filter(occurred_at__gte=since, logged_by__isnull=False)
            .values("logged_by__id", "logged_by__first_name", "logged_by__last_name")
            .annotate(count=Count("id"))
            .order_by("-count")
        )
        return [
            {
                "user_id": row["logged_by__id"],
                "name": f"{row['logged_by__first_name']} {row['logged_by__last_name']}".strip(),
                "interactions": row["count"],
            }
            for row in rows
        ]


class BidReportsView(APIView):
    """Module 14 — outreach funnel, response rate and decline breakdown."""

    permission_classes = [IsAuthenticated, RequiresCapability.of("reports:view")]

    def get(self, request):
        bidders = Bidder.objects.all()
        activities = BidderActivity.objects.all()

        # Filters from Module 14.
        if project := request.query_params.get("project"):
            bidders = bidders.filter(package__project_id=project)
            activities = activities.filter(bidder__package__project_id=project)
        if package := request.query_params.get("package"):
            bidders = bidders.filter(package_id=package)
            activities = activities.filter(bidder__package_id=package)
        if owner := request.query_params.get("owner"):
            bidders = bidders.filter(owner_id=owner)
            activities = activities.filter(bidder__owner_id=owner)
        if status_filter := request.query_params.get("status"):
            bidders = bidders.filter(status=status_filter)
        if date_from := request.query_params.get("date_from"):
            activities = activities.filter(occurred_at__date__gte=date_from)
        if date_to := request.query_params.get("date_to"):
            activities = activities.filter(occurred_at__date__lte=date_to)

        counts = {status: 0 for status in Bidder.Status.values}
        for row in bidders.values("status").annotate(count=Count("id")):
            counts[row["status"]] = row["count"]

        total = bidders.count()
        received = counts[Bidder.Status.BID_RECEIVED]
        declined = counts[Bidder.Status.DECLINED]
        responded = received + declined
        total_attempts = bidders.aggregate(total=Sum("outreach_attempts"))["total"] or 0

        return Response(
            {
                "total_bidders": total,
                "by_status": [
                    {"status": status, "count": counts[status]}
                    for status in Bidder.Status.values
                ],
                "funnel": {
                    "not_contacted": counts[Bidder.Status.NOT_CONTACTED],
                    "attempted": counts[Bidder.Status.ATTEMPTED],
                    "contacted": counts[Bidder.Status.CONTACTED],
                    "interested": counts[Bidder.Status.INTERESTED],
                    "follow_up_needed": counts[Bidder.Status.FOLLOW_UP_NEEDED],
                    "bid_expected": counts[Bidder.Status.BID_EXPECTED],
                    "bid_received": received,
                    "declined": declined,
                },
                "total_outreach_attempts": total_attempts,
                # Only meaningful once there is something to divide by — reporting 0%
                # on an empty project would read as a problem rather than "no data yet".
                "response_rate_percent": round(responded / total * 100) if total else None,
                "attempts_per_received_bid": (
                    round(total_attempts / received, 1) if received else None
                ),
                "average_attempts": bidders.aggregate(avg=Avg("outreach_attempts"))["avg"],
                "decline_reasons": [
                    {"reason": row["decline_reason__name"], "count": row["count"]}
                    for row in bidders.filter(decline_reason__isnull=False)
                    .values("decline_reason__name")
                    .annotate(count=Count("id"))
                    .order_by("-count")
                ],
                "activity_by_person": [
                    {
                        "user_id": row["logged_by__id"],
                        "name": f"{row['logged_by__first_name']} {row['logged_by__last_name']}".strip(),
                        "activities": row["count"],
                    }
                    for row in activities.filter(logged_by__isnull=False)
                    .values("logged_by__id", "logged_by__first_name", "logged_by__last_name")
                    .annotate(count=Count("id"))
                    .order_by("-count")
                ],
                "projects_in_scope": BiddingProject.objects.filter(
                    status=BiddingProject.Status.BIDDING
                ).count(),
            }
        )
