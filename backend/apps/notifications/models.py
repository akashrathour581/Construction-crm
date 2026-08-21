"""
In-app notifications (Module 21).

Notifications are per-recipient rows rather than a broadcast feed, so "unread" means
unread *for you* and a user only ever sees what they are entitled to.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models

from apps.core.models import TimeStampedModel


class Notification(TimeStampedModel):
    class Type(models.TextChoices):
        FOLLOW_UP_OVERDUE = "Follow-up Overdue", "Follow-up Overdue"
        FOLLOW_UP_DUE_TODAY = "Follow-up Due Today", "Follow-up Due Today"
        FOLLOW_UP_UPCOMING = "Follow-up Upcoming", "Follow-up Upcoming"
        BID_DUE = "Bid Due", "Bid Due"
        BID_EXPECTED = "Bid Expected", "Bid Expected"
        BID_RECEIVED = "Bid Received", "Bid Received"
        STATUS_CHANGE = "Status Change", "Status Change"
        PROPOSAL_AGING = "Proposal Aging", "Proposal Aging"
        ASSIGNED = "Assigned", "Assigned"
        SYSTEM = "System", "System"

    class Severity(models.TextChoices):
        INFO = "info", "Info"
        SUCCESS = "success", "Success"
        WARNING = "warning", "Warning"
        CRITICAL = "critical", "Critical"

    recipient = models.ForeignKey(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notifications"
    )
    notification_type = models.CharField(max_length=32, choices=Type.choices, db_index=True)
    severity = models.CharField(max_length=10, choices=Severity.choices, default=Severity.INFO)
    title = models.CharField(max_length=200)
    body = models.CharField(max_length=500, blank=True)
    #: In-app route the notification points at, e.g. `/bidders/12`.
    link = models.CharField(max_length=200, blank=True)
    read_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = [
            models.Index(fields=["recipient", "read_at", "-created_at"]),
        ]

    def __str__(self) -> str:
        return f"{self.recipient}: {self.title}"

    @property
    def read(self) -> bool:
        return self.read_at is not None


class NotificationPreference(TimeStampedModel):
    """Per-user switches for what raises a notification."""

    user = models.OneToOneField(
        settings.AUTH_USER_MODEL, on_delete=models.CASCADE, related_name="notification_preference"
    )
    email_digest = models.BooleanField(default=True)
    follow_up_reminders = models.BooleanField(default=True)
    bid_events = models.BooleanField(default=True)
    status_changes = models.BooleanField(default=True)
    assignments = models.BooleanField(default=True)

    def __str__(self) -> str:
        return f"Preferences for {self.user}"
