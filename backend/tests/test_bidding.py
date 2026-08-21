"""Bid Follow-up workflows (Modules 7–15 and the matching rules in Module 25)."""

from __future__ import annotations

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.bidding.models import Bidder, BidderActivity, BiddingProject, Package
from apps.crm.models import Opportunity, Task

pytestmark = pytest.mark.django_db


@pytest.fixture
def project(db, client_company, precon_manager):
    return BiddingProject.objects.create(
        name="Riverside Medical Center",
        project_number="P-2501",
        client=client_company,
        location="San Francisco, CA",
        bid_due_date=timezone.localdate() + timedelta(days=21),
        precon_owner=precon_manager,
    )


@pytest.fixture
def package(db, project, trade):
    return Package.objects.create(project=project, name="Electrical", trade=trade)


@pytest.fixture
def bidder(db, package, sub_company, coordinator):
    return Bidder.objects.create(package=package, company=sub_company, owner=coordinator)


class TestHierarchy:
    def test_project_rolls_up_packages_and_bidders(self, auth, precon_manager, bidder):
        response = auth(precon_manager).get(f"/api/projects/{bidder.package.project.pk}/")

        assert response.data["package_count"] == 1
        assert response.data["bidder_count"] == 1
        assert response.data["bids_received"] == 0

    def test_a_company_cannot_be_added_to_the_same_package_twice(
        self, auth, coordinator, package, sub_company, bidder
    ):
        response = auth(coordinator).post(
            "/api/bidders/", {"package": package.pk, "company": sub_company.pk}, format="json"
        )
        assert response.status_code in {400, 409}

    def test_package_names_are_unique_per_project(self, auth, precon_manager, project, package):
        response = auth(precon_manager).post(
            "/api/packages/", {"project": project.pk, "name": "Electrical"}, format="json"
        )
        assert response.status_code in {400, 409}


class TestStatusWorkflow:
    @pytest.mark.parametrize(
        ("outcome", "expected"),
        [
            ("No answer", Bidder.Status.ATTEMPTED),
            ("Left voicemail", Bidder.Status.ATTEMPTED),
            ("Spoke with contact", Bidder.Status.CONTACTED),
            ("Needs more information", Bidder.Status.FOLLOW_UP_NEEDED),
            ("Will submit a bid", Bidder.Status.BID_EXPECTED),
            ("Unsure about bidding", Bidder.Status.FOLLOW_UP_NEEDED),
            ("Wrong contact", Bidder.Status.ATTEMPTED),
        ],
    )
    def test_outcome_suggests_the_next_status(
        self, auth, coordinator, bidder, outcome, expected
    ):
        """Module 8 — the workflow the coordinator would otherwise apply by hand."""
        response = auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/log_activity/",
            {"activity_type": "Phone Call", "outcome": outcome},
            format="json",
        )

        assert response.status_code == 200
        assert response.data["suggested_status"] == expected
        assert response.data["bidder"]["status"] == expected

    def test_the_suggestion_can_be_overridden(self, auth, coordinator, bidder):
        response = auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/log_activity/",
            {
                "activity_type": "Phone Call",
                "outcome": "No answer",
                "status": Bidder.Status.INTERESTED,
            },
            format="json",
        )

        assert response.data["suggested_status"] == Bidder.Status.ATTEMPTED
        assert response.data["bidder"]["status"] == Bidder.Status.INTERESTED

    def test_the_suggestion_can_be_declined_entirely(self, auth, coordinator, bidder):
        response = auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/log_activity/",
            {
                "activity_type": "Phone Call",
                "outcome": "No answer",
                "apply_suggested_status": False,
            },
            format="json",
        )

        assert response.data["bidder"]["status"] == Bidder.Status.NOT_CONTACTED

    def test_outreach_attempts_increment(self, auth, coordinator, bidder):
        client = auth(coordinator)
        for _ in range(3):
            client.post(
                f"/api/bidders/{bidder.pk}/log_activity/",
                {"activity_type": "Phone Call", "outcome": "No answer"},
                format="json",
            )

        bidder.refresh_from_db()
        assert bidder.outreach_attempts == 3

    def test_internal_notes_do_not_count_as_outreach(self, auth, coordinator, bidder):
        auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/log_activity/",
            {"activity_type": "Internal Note", "notes": "Checked their licence."},
            format="json",
        )

        bidder.refresh_from_db()
        assert bidder.outreach_attempts == 0

    def test_declining_must_go_through_the_decline_endpoint(self, auth, coordinator, bidder):
        response = auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/log_activity/",
            {"activity_type": "Phone Call", "outcome": "Declined to bid"},
            format="json",
        )
        # Otherwise the decline reason would be lost (Module 25.6).
        assert response.status_code == 400


class TestBidExpectedReceivedDeclined:
    def test_mark_bid_expected(self, auth, coordinator, bidder):
        expected = timezone.localdate() + timedelta(days=5)

        response = auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/mark_bid_expected/",
            {"expected_bid_date": str(expected)},
            format="json",
        )

        assert response.status_code == 200
        bidder.refresh_from_db()
        assert bidder.status == Bidder.Status.BID_EXPECTED
        assert bidder.expected_bid_date == expected
        assert BidderActivity.objects.filter(bidder=bidder, status_to="Bid expected").exists()

    def test_bid_received_closes_open_follow_ups(self, auth, coordinator, bidder):
        """Module 25.4."""
        Task.objects.create(
            title="Chase quote",
            assigned_to=coordinator,
            due_date=timezone.localdate(),
            bidder=bidder,
            module=Task.Module.BID_FOLLOW_UP,
        )

        response = auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/mark_bid_received/", {}, format="json"
        )

        assert response.data["follow_ups_closed"] == 1
        bidder.refresh_from_db()
        assert bidder.status == Bidder.Status.BID_RECEIVED
        assert bidder.bid_received_at is not None
        assert bidder.bid_received_by == coordinator
        assert not Task.objects.filter(bidder=bidder, status=Task.Status.OPEN).exists()

    def test_bid_received_preserves_the_timeline(self, auth, coordinator, bidder):
        """Module 25.7 — history must survive the status change."""
        client = auth(coordinator)
        client.post(
            f"/api/bidders/{bidder.pk}/log_activity/",
            {"activity_type": "Bid Invite Sent"},
            format="json",
        )
        client.post(
            f"/api/bidders/{bidder.pk}/log_activity/",
            {"activity_type": "Phone Call", "outcome": "Spoke with contact"},
            format="json",
        )
        before = BidderActivity.objects.filter(bidder=bidder).count()

        client.post(f"/api/bidders/{bidder.pk}/mark_bid_received/", {}, format="json")

        after = BidderActivity.objects.filter(bidder=bidder).count()
        assert after > before
        assert BidderActivity.objects.filter(
            bidder=bidder, activity_type="Bid Invite Sent"
        ).exists()

    def test_decline_requires_a_reason(self, auth, coordinator, bidder):
        response = auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/decline/", {}, format="json"
        )
        assert response.status_code == 400
        assert "decline_reason" in response.data

    def test_decline_saves_reason_and_closes_follow_ups(
        self, auth, coordinator, bidder, decline_reason
    ):
        """Modules 25.5 and 25.6."""
        Task.objects.create(
            title="Chase quote",
            assigned_to=coordinator,
            due_date=timezone.localdate(),
            bidder=bidder,
            module=Task.Module.BID_FOLLOW_UP,
        )

        response = auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/decline/",
            {"decline_reason": decline_reason.pk, "decline_notes": "Booked through Q3."},
            format="json",
        )

        assert response.data["follow_ups_closed"] == 1
        bidder.refresh_from_db()
        assert bidder.status == Bidder.Status.DECLINED
        assert bidder.decline_reason == decline_reason
        assert not Task.objects.filter(bidder=bidder, status=Task.Status.OPEN).exists()

    def test_bid_amount_is_financial(self, auth, coordinator, precon_manager, bidder):
        auth(coordinator).post(
            f"/api/bidders/{bidder.pk}/mark_bid_received/",
            {"bid_amount": "125000.00"},
            format="json",
        )

        # The coordinator recorded it but must not read it back.
        masked = auth(coordinator).get(f"/api/bidders/{bidder.pk}/")
        assert "bid_amount" not in masked.data

        visible = auth(precon_manager).get(f"/api/bidders/{bidder.pk}/")
        assert visible.data["bid_amount"] == "125000.00"


class TestCallQueue:
    def test_due_and_overdue_bidders_appear(self, auth, coordinator, bidder):
        Task.objects.create(
            title="Chase quote",
            assigned_to=coordinator,
            due_date=timezone.localdate() - timedelta(days=1),
            bidder=bidder,
            module=Task.Module.BID_FOLLOW_UP,
        )

        response = auth(coordinator).get("/api/call-queue/")

        assert response.data["count"] == 1
        row = response.data["results"][0]
        assert row["company_name"] == bidder.company.name
        assert row["package_name"] == "Electrical"
        assert row["is_overdue"] is True

    def test_future_follow_ups_are_not_in_the_queue(self, auth, coordinator, bidder):
        Task.objects.create(
            title="Chase later",
            assigned_to=coordinator,
            due_date=timezone.localdate() + timedelta(days=5),
            bidder=bidder,
            module=Task.Module.BID_FOLLOW_UP,
        )

        assert auth(coordinator).get("/api/call-queue/").data["count"] == 0

    def test_received_and_declined_bidders_drop_out(
        self, auth, coordinator, bidder, decline_reason
    ):
        """Module 10's rule: no chasing a bidder that has already answered."""
        Task.objects.create(
            title="Chase quote",
            assigned_to=coordinator,
            due_date=timezone.localdate(),
            bidder=bidder,
            module=Task.Module.BID_FOLLOW_UP,
        )
        client = auth(coordinator)
        assert client.get("/api/call-queue/").data["count"] == 1

        client.post(f"/api/bidders/{bidder.pk}/mark_bid_received/", {}, format="json")
        assert client.get("/api/call-queue/").data["count"] == 0


class TestCrmTransfer:
    def test_transfer_copies_only_safe_fields(self, auth, precon_manager, client_company, contact):
        """Module 25.12 — no financial leak into Bid Follow-up."""
        opportunity = Opportunity.objects.create(
            name="Cedar Point Surgical Wing",
            company=client_company,
            primary_contact=contact,
            status=Opportunity.Status.ESTIMATING,
            estimated_value=9_800_000,
            proposal_value=9_500_000,
            location="Oakland, CA",
            bid_due_date=timezone.localdate() + timedelta(days=30),
        )

        response = auth(precon_manager).post(
            f"/api/opportunities/{opportunity.pk}/transfer_to_bidding/",
            {"project_number": "P-2502"},
            format="json",
        )

        assert response.status_code == 201
        body = response.data
        assert body["name"] == opportunity.name
        assert body["location"] == "Oakland, CA"
        assert body["client_name"] == client_company.name
        assert body["transferred_from_crm"] is True
        # The estimate must not appear anywhere in the bidding payload.
        assert "estimated_value" not in body
        assert "proposal_value" not in body
        assert "9800000" not in str(body)

    def test_transfer_is_not_repeatable(self, auth, precon_manager, client_company):
        opportunity = Opportunity.objects.create(
            name="Once Only", company=client_company, status=Opportunity.Status.ESTIMATING
        )
        client = auth(precon_manager)
        client.post(f"/api/opportunities/{opportunity.pk}/transfer_to_bidding/", {}, format="json")

        second = client.post(
            f"/api/opportunities/{opportunity.pk}/transfer_to_bidding/", {}, format="json"
        )
        assert second.status_code == 400

    def test_coordinator_cannot_transfer(self, auth, coordinator, client_company):
        """Transferring creates a project, so it needs `projects:create`."""
        opportunity = Opportunity.objects.create(
            name="Gated", company=client_company, status=Opportunity.Status.ESTIMATING
        )

        response = auth(coordinator).post(
            f"/api/opportunities/{opportunity.pk}/transfer_to_bidding/", {}, format="json"
        )
        assert response.status_code == 403
