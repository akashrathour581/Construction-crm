"""
Sales CRM models (Modules 2–5).

Four records carry the whole CRM:

* `Opportunity` — the pursuit, from lead to award.
* `Interaction` — anything that happened (call, email, site walk, note).
* `Task`       — anything that still has to happen. This is the unified follow-up/task
                 record shared with Bid Follow-up, which is what makes "My Tasks" one
                 list instead of two.
* `Proposal`   — a number sent to a client, with aging.
"""

from __future__ import annotations

from datetime import timedelta

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import BusinessModel
from apps.directory.models import Company, Contact


class Priority(models.TextChoices):
    LOW = "Low", "Low"
    MEDIUM = "Medium", "Medium"
    HIGH = "High", "High"
    URGENT = "Urgent", "Urgent"


class Opportunity(BusinessModel):
    """A pursuit being tracked through the bid log (Module 2.3)."""

    class Status(models.TextChoices):
        NEW_LEAD = "New Lead", "New Lead"
        REVIEWING = "Reviewing", "Reviewing"
        SITE_WALK_SCHEDULED = "Site Walk Scheduled", "Site Walk Scheduled"
        ESTIMATING = "Estimating", "Estimating"
        SUBMITTED = "Submitted", "Submitted"
        FOLLOW_UP = "Follow-Up", "Follow-Up"
        WON = "Won", "Won"
        LOST = "Lost", "Lost"
        NO_BID = "No Bid", "No Bid"
        ON_HOLD = "On Hold", "On Hold"

    #: Statuses that mean the pursuit is still live. Drives "open pipeline" and the
    #: "no follow-up scheduled" flag (Module 25.1).
    OPEN_STATUSES = (
        Status.NEW_LEAD,
        Status.REVIEWING,
        Status.SITE_WALK_SCHEDULED,
        Status.ESTIMATING,
        Status.SUBMITTED,
        Status.FOLLOW_UP,
    )
    CLOSED_STATUSES = (Status.WON, Status.LOST, Status.NO_BID)

    name = models.CharField(max_length=200, db_index=True)
    company = models.ForeignKey(Company, on_delete=models.PROTECT, related_name="opportunities")
    primary_contact = models.ForeignKey(
        Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="opportunities"
    )

    status = models.CharField(
        max_length=32, choices=Status.choices, default=Status.NEW_LEAD, db_index=True
    )
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)

    estimated_value = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)
    proposal_value = models.DecimalField(max_digits=14, decimal_places=2, null=True, blank=True)

    bid_due_date = models.DateField(null=True, blank=True, db_index=True)
    location = models.CharField(max_length=200, blank=True)

    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="assigned_opportunities",
    )
    estimator = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="estimating_opportunities",
    )

    notes = models.TextField(blank=True)
    outcome_reason = models.CharField(
        max_length=255, blank=True, help_text="Why the pursuit was won, lost or no-bid."
    )

    last_interaction_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ("-created_at",)
        verbose_name_plural = "opportunities"
        indexes = [
            models.Index(fields=["status", "bid_due_date"]),
            models.Index(fields=["assigned_to", "status"]),
            models.Index(fields=["company", "status"]),
        ]

    def __str__(self) -> str:
        return self.name

    @property
    def is_open(self) -> bool:
        return self.status in self.OPEN_STATUSES

    @property
    def has_open_follow_up(self) -> bool:
        """Module 25.1 — an open pursuit with nothing scheduled needs flagging."""
        return self.tasks.filter(status=Task.Status.OPEN).exists()

    @property
    def next_follow_up(self):
        return (
            self.tasks.filter(status=Task.Status.OPEN).order_by("due_date", "due_time").first()
        )


class Interaction(BusinessModel):
    """
    Something that happened. Interactions are the CRM timeline (Module 2.4) and are
    deliberately linkable to several records at once, so one logged call appears on the
    company, the contact and the opportunity.
    """

    class Type(models.TextChoices):
        PHONE_CALL = "Phone Call", "Phone Call"
        EMAIL = "Email", "Email"
        TEXT_MESSAGE = "Text Message", "Text Message"
        MEETING = "Meeting", "Meeting"
        SITE_WALK = "Site Walk", "Site Walk"
        PROPOSAL_SENT = "Proposal Sent", "Proposal Sent"
        PROPOSAL_FOLLOW_UP = "Proposal Follow-up", "Proposal Follow-up"
        ESTIMATE_REVISION = "Estimate Revision", "Estimate Revision"
        CONTRACT_DISCUSSION = "Contract Discussion", "Contract Discussion"
        REFERRAL_RECEIVED = "Referral Received", "Referral Received"
        VENDOR_SUB_COMMUNICATION = "Vendor/Sub Communication", "Vendor/Sub Communication"
        INTERNAL_NOTE = "Internal Note", "Internal Note"
        STATUS_CHANGE = "Status Change", "Status Change"
        OTHER = "Other", "Other"

    interaction_type = models.CharField(max_length=40, choices=Type.choices, db_index=True)
    subject = models.CharField(max_length=200)
    notes = models.TextField(blank=True)
    occurred_at = models.DateTimeField(default=timezone.now, db_index=True)

    #: The person who logged it. Never optional in practice — Module 25.13.
    logged_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name="interactions",
    )

    company = models.ForeignKey(
        Company, null=True, blank=True, on_delete=models.CASCADE, related_name="interactions"
    )
    contact = models.ForeignKey(
        Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="interactions"
    )
    opportunity = models.ForeignKey(
        Opportunity, null=True, blank=True, on_delete=models.CASCADE, related_name="interactions"
    )
    bidder = models.ForeignKey(
        "bidding.Bidder",
        null=True,
        blank=True,
        on_delete=models.CASCADE,
        related_name="crm_interactions",
    )

    #: Populated for status-change entries so the timeline can render "from → to".
    status_from = models.CharField(max_length=40, blank=True)
    status_to = models.CharField(max_length=40, blank=True)
    #: System entries (status changes, bid events) are not user-editable.
    is_system_generated = models.BooleanField(default=False)

    class Meta:
        ordering = ("-occurred_at",)
        indexes = [
            models.Index(fields=["company", "-occurred_at"]),
            models.Index(fields=["opportunity", "-occurred_at"]),
            models.Index(fields=["contact", "-occurred_at"]),
            models.Index(fields=["logged_by", "-occurred_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.interaction_type}: {self.subject}"

    def save(self, *args, **kwargs):
        super().save(*args, **kwargs)
        # Keep the "last contacted" stamps current so the Going Cold report and the
        # directory stay accurate without an extra query per row.
        for related in (self.company, self.contact, self.opportunity):
            if related is None:
                continue
            if related.last_interaction_at is None or related.last_interaction_at < self.occurred_at:
                related.last_interaction_at = self.occurred_at
                related.save(update_fields=["last_interaction_at", "updated_at"])


class Task(BusinessModel):
    """
    The unified follow-up / task record (Modules 3 and 4).

    One table serves both halves of the product: `module` says whether it came from the
    Sales CRM or Bid Follow-up, and the nullable links say what it is about. That is what
    lets "My Tasks" be a single list rather than two queues the user has to check.
    """

    class Module(models.TextChoices):
        CRM = "CRM", "Sales CRM"
        BID_FOLLOW_UP = "Bid Follow-Up", "Bid Follow-Up"

    class Type(models.TextChoices):
        PHONE_CALL = "Phone Call", "Phone Call"
        EMAIL = "Email", "Email"
        TEXT_MESSAGE = "Text Message", "Text Message"
        MEETING = "Meeting", "Meeting"
        SITE_WALK = "Site Walk", "Site Walk"
        PROPOSAL_FOLLOW_UP = "Proposal Follow-up", "Proposal Follow-up"
        ESTIMATE_REVISION_FOLLOW_UP = "Estimate Revision Follow-up", "Estimate Revision Follow-up"
        INTERNAL_REVIEW = "Internal Review", "Internal Review"
        OTHER = "Other", "Other"

    class Status(models.TextChoices):
        OPEN = "Open", "Open"
        COMPLETED = "Completed", "Completed"
        CANCELLED = "Cancelled", "Cancelled"

    title = models.CharField(max_length=200)
    description = models.TextField(blank=True)
    task_type = models.CharField(max_length=40, choices=Type.choices, default=Type.PHONE_CALL)
    module = models.CharField(
        max_length=20, choices=Module.choices, default=Module.CRM, db_index=True
    )

    assigned_to = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        on_delete=models.SET_NULL,
        related_name="assigned_tasks",
        db_index=True,
    )

    due_date = models.DateField(db_index=True)
    #: Optional per the spec — many follow-ups are "sometime that day".
    due_time = models.TimeField(null=True, blank=True)
    priority = models.CharField(max_length=10, choices=Priority.choices, default=Priority.MEDIUM)
    status = models.CharField(
        max_length=12, choices=Status.choices, default=Status.OPEN, db_index=True
    )

    company = models.ForeignKey(
        Company, null=True, blank=True, on_delete=models.CASCADE, related_name="tasks"
    )
    contact = models.ForeignKey(
        Contact, null=True, blank=True, on_delete=models.SET_NULL, related_name="tasks"
    )
    opportunity = models.ForeignKey(
        Opportunity, null=True, blank=True, on_delete=models.CASCADE, related_name="tasks"
    )
    bidder = models.ForeignKey(
        "bidding.Bidder", null=True, blank=True, on_delete=models.CASCADE, related_name="tasks"
    )

    outcome = models.TextField(blank=True)
    completed_at = models.DateTimeField(null=True, blank=True)
    completed_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="completed_tasks",
    )

    class Meta:
        ordering = ("due_date", "due_time", "-priority")
        indexes = [
            models.Index(fields=["assigned_to", "status", "due_date"]),
            models.Index(fields=["module", "status", "due_date"]),
            models.Index(fields=["bidder", "status"]),
        ]

    def __str__(self) -> str:
        return self.title

    @property
    def is_overdue(self) -> bool:
        return self.status == self.Status.OPEN and self.due_date < timezone.localdate()

    @property
    def is_due_today(self) -> bool:
        return self.status == self.Status.OPEN and self.due_date == timezone.localdate()

    @property
    def related_label(self) -> str:
        """Human name of whatever this task is about, for list rows and the queue."""
        if self.bidder_id:
            return str(self.bidder)
        if self.opportunity_id:
            return self.opportunity.name
        if self.contact_id:
            return self.contact.full_name
        if self.company_id:
            return self.company.name
        return ""

    def complete(self, user, outcome: str = "") -> None:
        self.status = self.Status.COMPLETED
        self.completed_at = timezone.now()
        self.completed_by = user
        self.outcome = outcome
        self.save(
            update_fields=["status", "completed_at", "completed_by", "outcome", "updated_at"]
        )


class Proposal(BusinessModel):
    """A number sent to a client, with aging (Module 5)."""

    class Outcome(models.TextChoices):
        PENDING = "Pending", "Pending"
        WON = "Won", "Won"
        LOST = "Lost", "Lost"
        WITHDRAWN = "Withdrawn", "Withdrawn"

    opportunity = models.ForeignKey(
        Opportunity, on_delete=models.CASCADE, related_name="proposals"
    )
    amount = models.DecimalField(max_digits=14, decimal_places=2)
    sent_date = models.DateField(db_index=True)
    outcome = models.CharField(
        max_length=12, choices=Outcome.choices, default=Outcome.PENDING, db_index=True
    )
    decided_on = models.DateField(null=True, blank=True)
    notes = models.TextField(blank=True)

    class Meta:
        ordering = ("-sent_date",)
        indexes = [models.Index(fields=["outcome", "sent_date"])]

    def __str__(self) -> str:
        return f"{self.opportunity.name} — {self.amount}"

    @property
    def age_in_days(self) -> int:
        return (timezone.localdate() - self.sent_date).days

    @property
    def is_aging(self) -> bool:
        """Module 25.2 — pending and 14+ days old warrants a nudge."""
        from django.conf import settings as django_settings

        if self.outcome != self.Outcome.PENDING:
            return False
        threshold = getattr(django_settings, "PROPOSAL_AGING_DAYS", 14)
        return self.sent_date <= timezone.localdate() - timedelta(days=threshold)
