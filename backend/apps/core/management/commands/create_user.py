"""
Create or update an application user with a role.

Used to stand up the first Owner account and to add staff before an invite flow exists.
Prefer this over `createsuperuser`, which cannot set the CRM role.
"""

from __future__ import annotations

import getpass

from django.contrib.auth import get_user_model
from django.core.management.base import BaseCommand, CommandError

from apps.core.permissions import ROLE_CHOICES

User = get_user_model()
ROLE_VALUES = [value for value, _ in ROLE_CHOICES]


class Command(BaseCommand):
    help = "Create or update a user with an application role."

    def add_arguments(self, parser):
        parser.add_argument("--email", required=True)
        parser.add_argument("--first-name", default="")
        parser.add_argument("--last-name", default="")
        parser.add_argument("--role", default="Viewer", choices=ROLE_VALUES)
        parser.add_argument("--job-title", default="")
        parser.add_argument(
            "--password",
            default=None,
            help="Omit to be prompted. Never pass a real password on a shared shell.",
        )
        parser.add_argument(
            "--staff",
            action="store_true",
            help="Also grant Django admin access.",
        )

    def handle(self, *args, **options):
        email = options["email"].strip().lower()
        password = options["password"] or getpass.getpass("Password: ")
        if not password:
            raise CommandError("A password is required.")

        user, created = User.objects.get_or_create(
            email=email,
            defaults={
                "first_name": options["first_name"],
                "last_name": options["last_name"],
                "role": options["role"],
                "job_title": options["job_title"],
            },
        )

        if not created:
            user.first_name = options["first_name"] or user.first_name
            user.last_name = options["last_name"] or user.last_name
            user.role = options["role"]
            user.job_title = options["job_title"] or user.job_title

        if options["staff"] or options["role"] == "Owner":
            user.is_staff = True
            user.is_superuser = options["role"] == "Owner"

        user.set_password(password)
        user.is_active = True
        user.status = User.Status.ACTIVE
        user.save()

        self.stdout.write(
            self.style.SUCCESS(
                f"{'Created' if created else 'Updated'} {user.email} as {user.role}."
            )
        )
