"""
Preconstruction Bid Follow-up (Modules 7–15).

The hierarchy is three levels deep:

    BiddingProject
      └── Package        (one trade: Electrical, HVAC, …)
            └── Bidder   (one subcontractor invited to quote that package)

A `Bidder` is the unit of work — it is what appears in the Call Queue, what carries a
status, and what accumulates outreach attempts and a timeline.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import BusinessModel
from apps.directory.models import Company, Contact, Trade


class BiddingProject(BusinessModel):
    """A job being bid. May be created by hand or transferred from a CRM opportunity."""

    class Status(models.TextChoices):
        BIDDING = "Bidding", "Bidding"
        SUBMITTED = "Submitted", "Submitted"
        AWARDED = "Awarded", "Awarded"
        LOST = "Lost", "Lost"
        CANCELLED = "Cancelled", "Cancelled"

    name = models.CharField(max_length=200, db_index=True)
    project_number = models.CharField(max_length=40, blank=True, db_index=True)
    client = models.ForeignKey(
        Company,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="bidding_projects",
    )
    location = models.CharField(max_length=200, blank=True)
    bid_due_date = models.DateField(null=True, blank=True, db_index=True)
    status = models.CharField(
        max_length=16, choices=Status.choices, default=Status.BIDDING, db_index=True
    )

    precon_owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="precon_projects",
        help_text="Preconstruction lead accountable for outreach on this project.",
    )

    notes = models.TextField(blank=True)

    #: Set when the project was transferred from the CRM (Module 7.1). Only safe
    #: project-level fields are copied — never proposal or estimate values.
    source_opportunity = models.OneToOneField(
        "crm.Opportunity",
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="bidding_project",
    )

    class Meta:
        ordering = ("-bid_due_date", "name")
        indexes = [models.Index(fields=["status", "bid_due_date"])]

    def __str__(self) -> str:
        return f"{self.project_number} {self.name}".strip()


class Package(BusinessModel):
    """A trade scope within a project that subcontractors are invited to quote."""

    project = models.ForeignKey(
        BiddingProject, on_delete=models.CASCADE, related_name="packages"
    )
    name = models.CharField(max_length=150)
    trade = models.ForeignKey(
        Trade, null=True, blank=True, on_delete=models.SET_NULL, related_name="packages"
    )
    scope_notes = models.TextField(blank=True)
    due_date = models.DateField(null=True, blank=True)
    sort_order = models.PositiveSmallIntegerField(default=100)

    class Meta:
        ordering = ("sort_order", "name")
        constraints = [
            models.UniqueConstraint(
                fields=["project", "name"],
                condition=models.Q(is_archived=False),
                name="bidding_package_unique_name_per_project",
            )
        ]

    def __str__(self) -> str:
        return f"{self.project.name} — {self.name}"


class DeclineReason(models.Model):
    """
    Lookup for why a subcontractor declined (Module 13). A table rather than choices so
    the client can extend the list without a deployment, and so reports can group on it.
    """

    name = models.CharField(max_length=120, unique=True)
    sort_order = models.PositiveSmallIntegerField(default=100)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("sort_order", "name")

    def __str__(self) -> str:
        return self.name


class Bidder(BusinessModel):
    """One subcontractor invited to quote one package."""

    class Status(models.TextChoices):
        NOT_CONTACTED = "Not contacted", "Not contacted"
        INVITE_SENT = "Invite sent", "Invite sent"
        ATTEMPTED = "Attempted", "Attempted"
        CONTACTED = "Contacted", "Contacted"
        NO_RESPONSE = "No response", "No response"
        WRONG_CONTACT = "Wrong contact", "Wrong contact"
        INTERESTED = "Interested", "Interested"
        NEEDS_INFORMATION = "Needs information", "Needs information"
        FOLLOW_UP_NEEDED = "Follow-up needed", "Follow-up needed"
        BID_EXPECTED = "Bid expected", "Bid expected"
        BID_RECEIVED = "Bid received", "Bid received"
        DECLINED = "Declined", "Declined"

    #: Statuses that take a bidder out of the chase — Module 10's queue rule.
    CLOSED_STATUSES = (Status.BID_RECEIVED, Status.DECLINED)

    package = models.ForeignKey(Package, on_delete=models.CASCADE, related_name="bidders")
    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="bids")
    contact = models.ForeignKey(
        Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="bids"
    )

    status = models.CharField(
        max_length=24, choices=Status.choices, default=Status.NOT_CONTACTED, db_index=True
    )
    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="owned_bidders",
    )

    #: Incremented by every outreach activity — the numerator of the response-rate report.
    outreach_attempts = models.PositiveSmallIntegerField(default=0)
    last_interaction_at = models.DateTimeField(null=True, blank=True, db_index=True)

    expected_bid_date = models.DateField(null=True, blank=True)
    bid_received_at = models.DateTimeField(null=True, blank=True)
    bid_received_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="received_bids",
    )
    bid_amount = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)

    decline_reason = models.ForeignKey(
        DeclineReason, null=True, blank=True, on_delete=models.SET_NULL, related_name="bidders"
    )
    decline_notes = models.CharField(max_length=255, blank=True)

    notes = models.TextField(blank=True)

    class Meta:
        ordering = ("company__name",)
        indexes = [
            models.Index(fields=["package", "status"]),
            models.Index(fields=["owner", "status"]),
            models.Index(fields=["status", "last_interaction_at"]),
        ]
        constraints = [
            models.UniqueConstraint(
                fields=["package", "company"],
                condition=models.Q(is_archived=False),
                name="bidding_bidder_unique_company_per_package",
            )
        ]

    def __str__(self) -> str:
        return f"{self.company.name} — {self.package.name}"

    @property
    def project(self) -> BiddingProject:
        return self.package.project

    @property
    def is_closed(self) -> bool:
        return self.status in self.CLOSED_STATUSES

    @property
    def next_follow_up(self):
        """The open task driving this bidder's place in the Call Queue."""
        return self.tasks.filter(status="Open").order_by("due_date", "due_time").first()

    def close_open_follow_ups(self, user, outcome: str) -> int:
        """
        Modules 25.4 and 25.5 — receiving a bid or a decline settles the chase, so the
        open tasks must not linger in someone's queue.
        """
        open_tasks = list(self.tasks.filter(status="Open"))
        for task in open_tasks:
            task.complete(user=user, outcome=outcome)
        return len(open_tasks)


class BidderActivity(BusinessModel):
    """
    A logged outreach attempt or event on a bidder (Module 9). Together these form the
    bidder timeline, which must survive every status change (Module 25.7).
    """

    class Type(models.TextChoices):
        PHONE_CALL = "Phone Call", "Phone Call"
        VOICEMAIL = "Voicemail", "Voicemail"
        EMAIL = "Email", "Email"
        TEXT_MESSAGE = "Text Message", "Text Message"
        MEETING = "Meeting", "Meeting"
        BID_INVITE_SENT = "Bid Invite Sent", "Bid Invite Sent"
        BID_DOCUMENTS_SENT = "Bid Documents Sent", "Bid Documents Sent"
        ADDENDUM_SENT = "Addendum Sent", "Addendum Sent"
        BID_RECEIVED = "Proposal/Bid Received", "Proposal/Bid Received"
        INTERNAL_NOTE = "Internal Note", "Internal Note"
        STATUS_CHANGE = "Status Change", "Status Change"
        OTHER = "Other", "Other"

    class Outcome(models.TextChoices):
        NO_ANSWER = "No answer", "No answer"
        LEFT_VOICEMAIL = "Left voicemail", "Left voicemail"
        SPOKE_WITH_CONTACT = "Spoke with contact", "Spoke with contact"
        NEEDS_INFORMATION = "Needs more information", "Needs more information"
        WILL_SUBMIT = "Will submit a bid", "Will submit a bid"
        UNSURE = "Unsure about bidding", "Unsure about bidding"
        DECLINED = "Declined to bid", "Declined to bid"
        WRONG_CONTACT = "Wrong contact", "Wrong contact"
        BID_RECEIVED = "Bid received", "Bid received"
        OTHER = "Other", "Other"

    #: Activity types that count as an outreach attempt for the reports.
    OUTREACH_TYPES = (
        Type.PHONE_CALL,
        Type.VOICEMAIL,
        Type.EMAIL,
        Type.TEXT_MESSAGE,
        Type.BID_INVITE_SENT,
        Type.BID_DOCUMENTS_SENT,
        Type.ADDENDUM_SENT,
    )

    bidder = models.ForeignKey(Bidder, on_delete=models.CASCADE, related_name="activities")
    activity_type = models.CharField(max_length=32, choices=Type.choices, db_index=True)
    outcome = models.CharField(max_length=32, choices=Outcome.choices, blank=True)
    notes = models.TextField(blank=True)
    occurred_at = models.DateTimeField(default=timezone.now, db_index=True)

    logged_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name="bidder_activities",
    )

    status_from = models.CharField(max_length=24, blank=True)
    status_to = models.CharField(max_length=24, blank=True)
    is_system_generated = models.BooleanField(default=False)

    class Meta:
        ordering = ("-occurred_at",)
        verbose_name_plural = "bidder activities"
        indexes = [models.Index(fields=["bidder", "-occurred_at"])]

    def __str__(self) -> str:
        return f"{self.bidder} — {self.activity_type}"

    def save(self, *args, **kwargs):
        is_new = self._state.adding
        super().save(*args, **kwargs)

        if not is_new:
            return

        bidder = self.bidder
        updates = ["last_interaction_at", "updated_at"]
        bidder.last_interaction_at = self.occurred_at
        if self.activity_type in self.OUTREACH_TYPES:
            bidder.outreach_attempts = models.F("outreach_attempts") + 1
            updates.append("outreach_attempts")
        bidder.save(update_fields=updates)


#: Module 8 — an outcome implies the status the coordinator almost always wants next.
#: Returned as a *suggestion*; the user can always override it.
OUTCOME_STATUS_SUGGESTIONS: dict[str, str] = {
    BidderActivity.Outcome.NO_ANSWER: Bidder.Status.ATTEMPTED,
    BidderActivity.Outcome.LEFT_VOICEMAIL: Bidder.Status.ATTEMPTED,
    BidderActivity.Outcome.SPOKE_WITH_CONTACT: Bidder.Status.CONTACTED,
    BidderActivity.Outcome.NEEDS_INFORMATION: Bidder.Status.FOLLOW_UP_NEEDED,
    BidderActivity.Outcome.WILL_SUBMIT: Bidder.Status.BID_EXPECTED,
    BidderActivity.Outcome.UNSURE: Bidder.Status.FOLLOW_UP_NEEDED,
    BidderActivity.Outcome.DECLINED: Bidder.Status.DECLINED,
    BidderActivity.Outcome.WRONG_CONTACT: Bidder.Status.ATTEMPTED,
    BidderActivity.Outcome.BID_RECEIVED: Bidder.Status.BID_RECEIVED,
}


def suggest_status(outcome: str) -> str | None:
    """Suggested next bidder status for a logged outcome, or None if there is no rule."""
    return OUTCOME_STATUS_SUGGESTIONS.get(outcome)
