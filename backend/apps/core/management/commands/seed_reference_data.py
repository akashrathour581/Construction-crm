"""
Seeds the lookup tables the application needs to function.

This is **reference data**, not demo data: trades and decline reasons are options the UI
offers, and the product cannot work without them. It is idempotent, so it is safe to run
on every deploy.
"""

from __future__ import annotations

from django.core.management.base import BaseCommand
from django.db import transaction
from django.utils.text import slugify

from apps.bidding.models import DeclineReason
from apps.directory.models import Trade

TRADES = [
    "Sitework",
    "Concrete",
    "Masonry",
    "Structural Steel",
    "Framing",
    "Roofing",
    "Waterproofing",
    "Doors & Hardware",
    "Glass & Glazing",
    "Drywall",
    "Flooring",
    "Painting",
    "Specialties",
    "Fire Protection",
    "Plumbing",
    "HVAC",
    "Electrical",
    "Low Voltage",
    "Elevators",
    "Landscaping",
]

# Module 13 — the reasons a subcontractor gives for not bidding.
DECLINE_REASONS = [
    "Too busy",
    "Outside service area",
    "Project too small",
    "Project too large",
    "Wrong trade",
    "Schedule conflict",
    "Missing information",
    "Not interested in this client/project type",
    "Pricing not competitive",
    "Already committed elsewhere",
    "Other",
]


class Command(BaseCommand):
    help = "Create or update the trade and decline-reason lookup tables."

    @transaction.atomic
    def handle(self, *args, **options):
        created_trades = 0
        for index, name in enumerate(TRADES):
            _, created = Trade.objects.update_or_create(
                slug=slugify(name),
                defaults={"name": name, "sort_order": (index + 1) * 10, "is_active": True},
            )
            created_trades += int(created)

        created_reasons = 0
        for index, name in enumerate(DECLINE_REASONS):
            _, created = DeclineReason.objects.update_or_create(
                name=name,
                defaults={"sort_order": (index + 1) * 10, "is_active": True},
            )
            created_reasons += int(created)

        self.stdout.write(
            self.style.SUCCESS(
                f"Reference data ready: {Trade.objects.count()} trades "
                f"({created_trades} new), {DeclineReason.objects.count()} decline reasons "
                f"({created_reasons} new)."
            )
        )
