"""Notification endpoints and the scheduled sweeps (Module 21)."""

from __future__ import annotations

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.bidding.models import Bidder, BiddingProject, Package
from apps.crm.models import Opportunity, Proposal, Task
from apps.notifications.models import Notification, NotificationPreference
from apps.notifications.tasks import (
    sweep_aging_proposals,
    sweep_bid_due_dates,
    sweep_expected_bids,
    sweep_follow_ups,
)

pytestmark = pytest.mark.django_db


class TestNotificationEndpoints:
    def test_a_user_only_sees_their_own(self, auth, precon_manager, coordinator):
        Notification.objects.create(
            recipient=precon_manager, notification_type="System", title="Yours"
        )
        Notification.objects.create(
            recipient=coordinator, notification_type="System", title="Theirs"
        )

        response = auth(precon_manager).get("/api/notifications/")

        assert response.data["count"] == 1
        assert response.data["results"][0]["title"] == "Yours"

    def test_unread_count_and_mark_read(self, auth, precon_manager):
        notification = Notification.objects.create(
            recipient=precon_manager, notification_type="System", title="Unread"
        )
        client = auth(precon_manager)

        assert client.get("/api/notifications/unread-count/").data["count"] == 1

        client.post(f"/api/notifications/{notification.pk}/read/", {}, format="json")

        assert client.get("/api/notifications/unread-count/").data["count"] == 0

    def test_mark_all_read(self, auth, precon_manager):
        for index in range(3):
            Notification.objects.create(
                recipient=precon_manager, notification_type="System", title=f"N{index}"
            )
        client = auth(precon_manager)

        assert client.post("/api/notifications/read-all/", {}, format="json").data["count"] == 3
        assert client.get("/api/notifications/unread-count/").data["count"] == 0

    def test_preferences_round_trip(self, auth, precon_manager):
        client = auth(precon_manager)

        assert client.get("/api/notifications/preferences/").data["follow_up_reminders"] is True

        response = client.patch(
            "/api/notifications/preferences/", {"follow_up_reminders": False}, format="json"
        )
        assert response.data["follow_up_reminders"] is False


class TestSweeps:
    def test_overdue_follow_up_raises_one_alert_not_many(
        self, precon_manager, client_company
    ):
        Task.objects.create(
            title="Chase the owner",
            assigned_to=precon_manager,
            due_date=timezone.localdate() - timedelta(days=3),
            company=client_company,
        )

        first = sweep_follow_ups()
        second = sweep_follow_ups()

        assert first["overdue"] == 1
        # Re-running must not stack duplicates on top of the unread one.
        assert second["overdue"] == 0
        assert Notification.objects.filter(recipient=precon_manager).count() == 1

    def test_preferences_suppress_the_alert(self, precon_manager, client_company):
        NotificationPreference.objects.create(
            user=precon_manager, follow_up_reminders=False
        )
        Task.objects.create(
            title="Chase",
            assigned_to=precon_manager,
            due_date=timezone.localdate() - timedelta(days=1),
            company=client_company,
        )

        assert sweep_follow_ups()["overdue"] == 0
        assert Notification.objects.count() == 0

    def test_bid_due_date_warning(self, precon_manager, client_company):
        BiddingProject.objects.create(
            name="Riverside",
            client=client_company,
            bid_due_date=timezone.localdate() + timedelta(days=2),
            precon_owner=precon_manager,
        )

        assert sweep_bid_due_dates() == 1
        notification = Notification.objects.get(recipient=precon_manager)
        assert notification.notification_type == Notification.Type.BID_DUE

    def test_expected_bid_that_never_arrived(
        self, coordinator, client_company, sub_company, trade
    ):
        project = BiddingProject.objects.create(name="Riverside", client=client_company)
        package = Package.objects.create(project=project, name="Electrical", trade=trade)
        Bidder.objects.create(
            package=package,
            company=sub_company,
            owner=coordinator,
            status=Bidder.Status.BID_EXPECTED,
            expected_bid_date=timezone.localdate() - timedelta(days=1),
        )

        assert sweep_expected_bids() == 1
        assert Notification.objects.filter(recipient=coordinator).exists()

    def test_aging_proposal_alert(self, precon_manager, client_company):
        opportunity = Opportunity.objects.create(
            name="Cedar Point",
            company=client_company,
            status=Opportunity.Status.SUBMITTED,
            assigned_to=precon_manager,
        )
        Proposal.objects.create(
            opportunity=opportunity,
            amount=100_000,
            sent_date=timezone.localdate() - timedelta(days=21),
        )

        assert sweep_aging_proposals() == 1
        notification = Notification.objects.get(recipient=precon_manager)
        assert "21 days" in notification.title

    def test_fresh_proposal_is_not_flagged(self, precon_manager, client_company):
        opportunity = Opportunity.objects.create(
            name="Fresh",
            company=client_company,
            status=Opportunity.Status.SUBMITTED,
            assigned_to=precon_manager,
        )
        Proposal.objects.create(
            opportunity=opportunity, amount=100_000, sent_date=timezone.localdate()
        )

        assert sweep_aging_proposals() == 0
