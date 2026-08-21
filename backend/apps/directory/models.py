"""
The shared directory (Module 2.2 and Module 15).

There is exactly **one** Company table and one Contact table. Clients, owners, general
contractors, architects, subcontractors and vendors are all companies distinguished by
`company_type`, and the Bid Follow-up module reads the same rows. Keeping a second
address book for subcontractors is the mistake this design exists to avoid.
"""

from __future__ import annotations

from django.conf import settings
from django.db import models
from django.utils import timezone

from apps.core.models import BusinessModel


class Trade(models.Model):
    """
    Trade lookup used to categorise subcontractors and to name bid packages
    (Electrical, HVAC, Plumbing, …). A table rather than a choices list so the client can
    add trades without a deployment.
    """

    name = models.CharField(max_length=80, unique=True)
    slug = models.SlugField(max_length=80, unique=True)
    sort_order = models.PositiveSmallIntegerField(default=100)
    is_active = models.BooleanField(default=True)

    class Meta:
        ordering = ("sort_order", "name")

    def __str__(self) -> str:
        return self.name


class Company(BusinessModel):
    """An organisation the business deals with, in any capacity."""

    class Type(models.TextChoices):
        CLIENT = "Client", "Client"
        OWNER_DEVELOPER = "Owner/Developer", "Owner / Developer"
        GENERAL_CONTRACTOR = "General Contractor", "General Contractor"
        ARCHITECT = "Architect", "Architect"
        ENGINEER = "Engineer", "Engineer"
        SUBCONTRACTOR = "Subcontractor", "Subcontractor"
        VENDOR = "Vendor/Supplier", "Vendor / Supplier"
        CONSULTANT = "Consultant", "Consultant"
        OTHER = "Other", "Other"

    class Relationship(models.TextChoices):
        PROSPECT = "Prospect", "Prospect"
        ACTIVE = "Active", "Active"
        PREFERRED = "Preferred", "Preferred"
        INACTIVE = "Inactive", "Inactive"
        DO_NOT_USE = "Do Not Use", "Do Not Use"

    name = models.CharField(max_length=200, db_index=True)
    company_type = models.CharField(
        max_length=32, choices=Type.choices, default=Type.CLIENT, db_index=True
    )
    #: Only meaningful for subcontractors and vendors; drives package matching.
    trades = models.ManyToManyField(Trade, blank=True, related_name="companies")

    phone = models.CharField(max_length=32, blank=True)
    email = models.EmailField(blank=True)
    website = models.CharField(max_length=200, blank=True)

    address_line1 = models.CharField(max_length=200, blank=True)
    city = models.CharField(max_length=100, blank=True, db_index=True)
    state = models.CharField(max_length=50, blank=True, db_index=True)
    postal_code = models.CharField(max_length=20, blank=True)

    relationship = models.CharField(
        max_length=20, choices=Relationship.choices, default=Relationship.PROSPECT, db_index=True
    )
    is_active = models.BooleanField(default=True, db_index=True)

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="owned_companies",
        help_text="Internal user accountable for this relationship.",
    )

    notes = models.TextField(blank=True)
    #: Hidden from roles without `confidential:view` (Module 25.9).
    confidential_notes = models.TextField(blank=True)

    # Subcontractor qualification. Optional — only used when company_type is a bid party.
    prequalified = models.BooleanField(default=False)
    license_number = models.CharField(max_length=60, blank=True)
    insurance_expires_on = models.DateField(null=True, blank=True)

    #: Denormalised from the interaction log so "going cold" reports stay cheap.
    last_interaction_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ("name",)
        verbose_name_plural = "companies"
        indexes = [
            models.Index(fields=["company_type", "is_active"]),
            models.Index(fields=["name"]),
        ]
        constraints = [
            models.UniqueConstraint(
                models.functions.Lower("name"),
                name="directory_company_unique_name_ci",
                condition=models.Q(is_archived=False),
            )
        ]

    def __str__(self) -> str:
        return self.name

    @property
    def location(self) -> str:
        return ", ".join(part for part in (self.city, self.state) if part)

    @property
    def is_bid_party(self) -> bool:
        """True for companies that can be invited to bid a package."""
        return self.company_type in {self.Type.SUBCONTRACTOR, self.Type.VENDOR}

    def touch_interaction(self, when=None) -> None:
        """Called whenever an interaction is logged against this company."""
        self.last_interaction_at = when or timezone.now()
        self.save(update_fields=["last_interaction_at", "updated_at"])


class Contact(BusinessModel):
    """A person at a company. Every contact belongs to exactly one directory company."""

    first_name = models.CharField(max_length=80)
    last_name = models.CharField(max_length=80)
    company = models.ForeignKey(Company, on_delete=models.CASCADE, related_name="contacts")
    job_title = models.CharField(max_length=120, blank=True)

    email = models.EmailField(blank=True)
    phone = models.CharField(max_length=32, blank=True)
    mobile = models.CharField(max_length=32, blank=True)

    is_primary = models.BooleanField(default=False)
    is_active = models.BooleanField(default=True, db_index=True)
    notes = models.TextField(blank=True)

    owner = models.ForeignKey(
        settings.AUTH_USER_MODEL,
        null=True,
        blank=True,
        on_delete=models.SET_NULL,
        related_name="owned_contacts",
    )

    last_interaction_at = models.DateTimeField(null=True, blank=True, db_index=True)

    class Meta:
        ordering = ("first_name", "last_name")
        indexes = [
            models.Index(fields=["company", "is_active"]),
            models.Index(fields=["last_name", "first_name"]),
        ]
        constraints = [
            # At most one primary contact per company.
            models.UniqueConstraint(
                fields=["company"],
                condition=models.Q(is_primary=True, is_archived=False),
                name="directory_contact_single_primary_per_company",
            )
        ]

    def __str__(self) -> str:
        return self.full_name

    @property
    def full_name(self) -> str:
        return f"{self.first_name} {self.last_name}".strip()

    def save(self, *args, **kwargs):
        # Promoting a contact to primary demotes the previous one, so the unique
        # constraint above can never be violated by an ordinary edit.
        if self.is_primary and self.company_id:
            Contact.objects.filter(company_id=self.company_id, is_primary=True).exclude(
                pk=self.pk
            ).update(is_primary=False)
        super().save(*args, **kwargs)

    def touch_interaction(self, when=None) -> None:
        self.last_interaction_at = when or timezone.now()
        self.save(update_fields=["last_interaction_at", "updated_at"])
