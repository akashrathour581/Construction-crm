"""
Notification creation.

Kept out of the views so the same rules apply whether an alert is raised by a user
action, a Celery sweep or a management command. Preferences are honoured here, once,
rather than at each call site.
"""

from __future__ import annotations

from django.db.models import QuerySet

from .models import Notification, NotificationPreference

#: Which preference switch governs each notification type.
PREFERENCE_FOR_TYPE = {
    Notification.Type.FOLLOW_UP_OVERDUE: "follow_up_reminders",
    Notification.Type.FOLLOW_UP_DUE_TODAY: "follow_up_reminders",
    Notification.Type.FOLLOW_UP_UPCOMING: "follow_up_reminders",
    Notification.Type.BID_DUE: "bid_events",
    Notification.Type.BID_EXPECTED: "bid_events",
    Notification.Type.BID_RECEIVED: "bid_events",
    Notification.Type.STATUS_CHANGE: "status_changes",
    Notification.Type.ASSIGNED: "assignments",
    Notification.Type.PROPOSAL_AGING: "follow_up_reminders",
}


def wants(user, notification_type: str) -> bool:
    """False when the recipient has switched this category off."""
    field = PREFERENCE_FOR_TYPE.get(notification_type)
    if field is None:
        return True
    preference, _ = NotificationPreference.objects.get_or_create(user=user)
    return getattr(preference, field, True)


def notify(
    *,
    recipient,
    notification_type: str,
    title: str,
    body: str = "",
    link: str = "",
    severity: str = Notification.Severity.INFO,
    dedupe_key: str | None = None,
) -> Notification | None:
    """
    Create a notification for one user.

    `dedupe_key` prevents the daily sweep from stacking up an identical unread alert
    every time it runs — a queue of forty copies of "follow-up overdue" is noise, not a
    reminder.
    """
    if recipient is None or not wants(recipient, notification_type):
        return None

    if dedupe_key:
        existing: QuerySet[Notification] = Notification.objects.filter(
            recipient=recipient,
            notification_type=notification_type,
            link=link,
            read_at__isnull=True,
        )
        if existing.exists():
            return None

    return Notification.objects.create(
        recipient=recipient,
        notification_type=notification_type,
        severity=severity,
        title=title[:200],
        body=body[:500],
        link=link[:200],
    )
