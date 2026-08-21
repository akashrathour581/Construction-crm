"""
Scheduled notification sweeps (Module 21).

These run on Celery beat. Each one is idempotent: re-running it on the same day does not
duplicate an unread alert, so a retry or an overlapping schedule is harmless.
"""

from __future__ import annotations

from datetime import timedelta

from celery import shared_task
from django.conf import settings
from django.utils import timezone

from apps.bidding.models import Bidder, BiddingProject
from apps.crm.models import Proposal, Task

from .models import Notification
from .services import notify


@shared_task(name="notifications.sweep_follow_ups")
def sweep_follow_ups() -> dict[str, int]:
    """Alert owners about follow-ups that are overdue, due today or due tomorrow."""
    today = timezone.localdate()
    created = {"overdue": 0, "today": 0, "upcoming": 0}

    buckets = (
        ("overdue", Task.objects.filter(status=Task.Status.OPEN, due_date__lt=today),
         Notification.Type.FOLLOW_UP_OVERDUE, Notification.Severity.CRITICAL, "Follow-up overdue"),
        ("today", Task.objects.filter(status=Task.Status.OPEN, due_date=today),
         Notification.Type.FOLLOW_UP_DUE_TODAY, Notification.Severity.WARNING, "Follow-up due today"),
        ("upcoming", Task.objects.filter(status=Task.Status.OPEN, due_date=today + timedelta(days=1)),
         Notification.Type.FOLLOW_UP_UPCOMING, Notification.Severity.INFO, "Follow-up due tomorrow"),
    )

    for key, queryset, notification_type, severity, title in buckets:
        for task in queryset.select_related("assigned_to", "bidder", "opportunity", "company"):
            link = (
                f"/bidders/{task.bidder_id}"
                if task.bidder_id
                else f"/opportunities/{task.opportunity_id}"
                if task.opportunity_id
                else "/tasks"
            )
            if notify(
                recipient=task.assigned_to,
                notification_type=notification_type,
                title=title,
                body=f"{task.title} — {task.related_label}".strip(" —"),
                link=link,
                severity=severity,
                dedupe_key=f"task:{task.pk}",
            ):
                created[key] += 1

    return created


@shared_task(name="notifications.sweep_bid_due_dates")
def sweep_bid_due_dates(days_ahead: int = 3) -> int:
    """Warn the preconstruction owner when a project's bid date is close."""
    today = timezone.localdate()
    horizon = today + timedelta(days=days_ahead)
    count = 0

    projects = BiddingProject.objects.filter(
        status=BiddingProject.Status.BIDDING,
        bid_due_date__gte=today,
        bid_due_date__lte=horizon,
        precon_owner__isnull=False,
    ).select_related("precon_owner")

    for project in projects:
        remaining = (project.bid_due_date - today).days
        if notify(
            recipient=project.precon_owner,
            notification_type=Notification.Type.BID_DUE,
            title=f"Bid due in {remaining} day{'s' if remaining != 1 else ''}",
            body=project.name,
            link=f"/projects/{project.pk}",
            severity=Notification.Severity.WARNING,
            dedupe_key=f"project:{project.pk}",
        ):
            count += 1

    return count


@shared_task(name="notifications.sweep_expected_bids")
def sweep_expected_bids() -> int:
    """Chase bidders who promised a number by a date that has now passed."""
    today = timezone.localdate()
    count = 0

    bidders = Bidder.objects.filter(
        status=Bidder.Status.BID_EXPECTED,
        expected_bid_date__lt=today,
        owner__isnull=False,
    ).select_related("owner", "company", "package")

    for bidder in bidders:
        if notify(
            recipient=bidder.owner,
            notification_type=Notification.Type.BID_EXPECTED,
            title="Expected bid has not arrived",
            body=f"{bidder.company.name} — {bidder.package.name}",
            link=f"/bidders/{bidder.pk}",
            severity=Notification.Severity.WARNING,
            dedupe_key=f"bidder:{bidder.pk}",
        ):
            count += 1

    return count


@shared_task(name="notifications.sweep_aging_proposals")
def sweep_aging_proposals() -> int:
    """Module 25.2 — nudge the owner when a pending proposal passes the threshold."""
    cutoff = timezone.localdate() - timedelta(days=settings.PROPOSAL_AGING_DAYS)
    count = 0

    proposals = Proposal.objects.filter(
        outcome=Proposal.Outcome.PENDING, sent_date__lte=cutoff
    ).select_related("opportunity", "opportunity__assigned_to")

    for proposal in proposals:
        if notify(
            recipient=proposal.opportunity.assigned_to,
            notification_type=Notification.Type.PROPOSAL_AGING,
            title=f"Proposal pending {proposal.age_in_days} days",
            body=proposal.opportunity.name,
            link=f"/opportunities/{proposal.opportunity_id}",
            severity=Notification.Severity.WARNING,
            dedupe_key=f"proposal:{proposal.pk}",
        ):
            count += 1

    return count


@shared_task(name="notifications.run_daily_sweeps")
def run_daily_sweeps() -> dict:
    """Single entry point for Celery beat."""
    return {
        "follow_ups": sweep_follow_ups(),
        "bid_due_dates": sweep_bid_due_dates(),
        "expected_bids": sweep_expected_bids(),
        "aging_proposals": sweep_aging_proposals(),
    }
