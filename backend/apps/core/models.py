"""
Base models shared by every business app.

Three concerns are separated so an app can mix in only what it needs:

* `TimeStampedModel` — created/updated timestamps.
* `AuthoredModel`    — who created and last changed the row (Module 18).
* `ArchivableModel`  — archive instead of delete, with who and when (Module 17).

`BusinessModel` combines all three and is what most records inherit.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.utils import timezone

from .middleware import get_current_user


class TimeStampedModel(models.Model):
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)
    updated_at = models.DateTimeField(auto_now=True)

    class Meta:
        abstract = True


class AuthoredModel(TimeStampedModel):
    """Attributes every write to a real authenticated user."""

    created_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="%(app_label)s_%(class)s_created",
    )
    updated_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="%(app_label)s_%(class)s_updated",
    )

    class Meta:
        abstract = True

    def save(self, *args, **kwargs):
        user = get_current_user()
        if user is not None and getattr(user, "is_authenticated", False):
            if self._state.adding and self.created_by_id is None:
                self.created_by = user
            self.updated_by = user
        super().save(*args, **kwargs)


class ActiveManager(models.Manager):
    """Default manager that hides archived rows."""

    def get_queryset(self):
        return super().get_queryset().filter(is_archived=False)


class ArchivableModel(models.Model):
    """
    Soft delete. Important business records are never hard-deleted — the timeline and
    the audit trail have to survive.
    """

    is_archived = models.BooleanField(default=False, db_index=True)
    archived_at = models.DateTimeField(null=True, blank=True)
    archived_by = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="%(app_label)s_%(class)s_archived",
    )
    archive_reason = models.CharField(max_length=255, blank=True)

    # `objects` hides archived rows; `all_objects` is the escape hatch for restore views
    # and reports that need the full history.
    objects = ActiveManager()
    all_objects = models.Manager()

    class Meta:
        abstract = True

    def archive(self, user=None, reason: str = "") -> None:
        self.is_archived = True
        self.archived_at = timezone.now()
        self.archived_by = user or get_current_user()
        self.archive_reason = reason
        self.save(update_fields=["is_archived", "archived_at", "archived_by", "archive_reason", "updated_at"])

    def restore(self) -> None:
        self.is_archived = False
        self.archived_at = None
        self.archived_by = None
        self.archive_reason = ""
        self.save(update_fields=["is_archived", "archived_at", "archived_by", "archive_reason", "updated_at"])


class BusinessModel(AuthoredModel, ArchivableModel):
    """Timestamps + authorship + archiving. The base for every business record."""

    class Meta:
        abstract = True


class AuditLog(models.Model):
    """
    Append-only record of important business actions (Module 18).

    Deliberately denormalised: `object_label` keeps a readable name even after the target
    row is archived or its parent renamed, so the log stays useful for a compliance
    question a year later.
    """

    class Action(models.TextChoices):
        CREATED = "created", "Created"
        UPDATED = "updated", "Updated"
        STATUS_CHANGED = "status_changed", "Status changed"
        COMPLETED = "completed", "Completed"
        ARCHIVED = "archived", "Archived"
        RESTORED = "restored", "Restored"
        TRANSFERRED = "transferred", "Transferred"
        EXPORTED = "exported", "Exported"
        PERMISSION_DENIED = "permission_denied", "Permission denied"

    actor = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="audit_entries",
    )
    action = models.CharField(max_length=32, choices=Action.choices, db_index=True)
    object_type = models.CharField(max_length=64, db_index=True)
    object_id = models.CharField(max_length=64, db_index=True)
    object_label = models.CharField(max_length=255, blank=True)
    summary = models.CharField(max_length=255, blank=True)
    changes = models.JSONField(default=dict, blank=True)
    ip_address = models.GenericIPAddressField(null=True, blank=True)
    created_at = models.DateTimeField(auto_now_add=True, db_index=True)

    class Meta:
        ordering = ("-created_at",)
        indexes = [
            models.Index(fields=["object_type", "object_id"]),
            models.Index(fields=["actor", "-created_at"]),
        ]
        verbose_name = "audit log entry"
        verbose_name_plural = "audit log"

    def __str__(self) -> str:  # pragma: no cover - admin convenience
        return f"{self.actor} {self.action} {self.object_type}#{self.object_id}"


def record_audit(
    *,
    actor,
    action: str,
    obj,
    summary: str = "",
    changes: dict | None = None,
    request=None,
) -> AuditLog:
    """Write an audit entry for `obj`. Safe to call from views, serializers and tasks."""
    ip = None
    if request is not None:
        forwarded = request.META.get("HTTP_X_FORWARDED_FOR", "")
        ip = forwarded.split(",")[0].strip() or request.META.get("REMOTE_ADDR")

    return AuditLog.objects.create(
        actor=actor if getattr(actor, "is_authenticated", False) else None,
        action=action,
        object_type=obj.__class__.__name__,
        object_id=str(getattr(obj, "pk", "")),
        object_label=str(obj)[:255],
        summary=summary[:255],
        changes=changes or {},
        ip_address=ip,
    )
