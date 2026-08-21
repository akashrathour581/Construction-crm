"""Dashboard, CRM home and report endpoints (Modules 1, 2.1, 6, 14)."""

from __future__ import annotations

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.bidding.models import Bidder, BiddingProject, Package
from apps.crm.models import Interaction, Opportunity, Proposal, Task

pytestmark = pytest.mark.django_db


@pytest.fixture
def crm_data(db, client_company, contact, precon_manager, coordinator):
    today = timezone.localdate()

    open_opp = Opportunity.objects.create(
        name="Riverside Medical Center",
        company=client_company,
        primary_contact=contact,
        status=Opportunity.Status.ESTIMATING,
        estimated_value=4_000_000,
        assigned_to=precon_manager,
    )
    scheduled_opp = Opportunity.objects.create(
        name="Cedar Point Wing",
        company=client_company,
        status=Opportunity.Status.SUBMITTED,
        estimated_value=2_000_000,
        assigned_to=precon_manager,
    )
    Opportunity.objects.create(
        name="Won job",
        company=client_company,
        status=Opportunity.Status.WON,
        estimated_value=1_000_000,
        outcome_reason="Best value",
        assigned_to=precon_manager,
    )

    Task.objects.create(
        title="Chase the submitted proposal",
        assigned_to=precon_manager,
        due_date=today + timedelta(days=2),
        opportunity=scheduled_opp,
        company=client_company,
    )
    Task.objects.create(
        title="Overdue call",
        assigned_to=precon_manager,
        due_date=today - timedelta(days=2),
        company=client_company,
    )
    Task.objects.create(
        title="Someone else's overdue",
        assigned_to=coordinator,
        due_date=today - timedelta(days=1),
        company=client_company,
    )

    Proposal.objects.create(
        opportunity=scheduled_opp, amount=2_000_000, sent_date=today - timedelta(days=20)
    )
    Proposal.objects.create(opportunity=open_opp, amount=4_000_000, sent_date=today)

    Interaction.objects.create(
        interaction_type=Interaction.Type.PHONE_CALL,
        subject="Kickoff call",
        logged_by=precon_manager,
        company=client_company,
        opportunity=open_opp,
    )
    return {"open": open_opp, "scheduled": scheduled_opp}


class TestDashboard:
    def test_personal_counts(self, auth, precon_manager, crm_data):
        response = auth(precon_manager).get("/api/dashboard/")

        assert response.status_code == 200
        counts = response.data["counts"]
        assert counts["my_overdue"] == 1
        assert counts["upcoming"] == 1
        assert counts["open_assigned_items"] == 2

    def test_my_work_today_only_shows_my_tasks(self, auth, precon_manager, crm_data):
        response = auth(precon_manager).get("/api/dashboard/")

        titles = {row["title"] for row in response.data["my_work_today"]}
        assert "Overdue call" in titles
        assert "Someone else's overdue" not in titles

    def test_team_panel_only_for_team_visibility(self, auth, precon_manager, estimator, crm_data):
        manager_view = auth(precon_manager).get("/api/dashboard/")
        assert "team" in manager_view.data
        assert manager_view.data["team"]["overdue_tasks"] == 2

        estimator_view = auth(estimator).get("/api/dashboard/")
        assert "team" not in estimator_view.data


class TestCrmHome:
    def test_headline_figures(self, auth, precon_manager, crm_data):
        response = auth(precon_manager).get("/api/crm/home/")

        assert response.status_code == 200
        assert response.data["active_bids"] == 2
        assert response.data["pending_proposals"] == 2
        assert response.data["aging_proposals"] == 1
        assert response.data["aging_threshold_days"] == 14

    def test_opportunities_without_follow_up_are_listed(self, auth, precon_manager, crm_data):
        response = auth(precon_manager).get("/api/crm/home/")

        # Only the pursuit with no open task should be flagged.
        assert response.data["bids_without_follow_up"] == 1
        names = {row["name"] for row in response.data["opportunities_without_follow_up"]}
        assert names == {"Riverside Medical Center"}

    def test_pipeline_value_is_financial(self, auth, precon_manager, coordinator, crm_data):
        with_money = auth(precon_manager).get("/api/crm/home/")
        assert with_money.data["open_pipeline_value"] == 6_000_000

        without_money = auth(coordinator).get("/api/crm/home/")
        # Absent, not zero — a zero would still be a disclosure.
        assert "open_pipeline_value" not in without_money.data


class TestCrmReports:
    def test_pipeline_and_win_loss(self, auth, precon_manager, crm_data):
        response = auth(precon_manager).get("/api/reports/crm/")

        assert response.status_code == 200
        assert response.data["opportunity_counts"]["won"] == 1
        assert response.data["win_loss"]["win_rate_percent"] == 100
        statuses = {row["status"] for row in response.data["pipeline_by_status"]}
        assert "Site Walk Scheduled" in statuses

    def test_going_cold_lists_uncontacted_companies(self, auth, precon_manager, crm_data):
        response = auth(precon_manager).get("/api/reports/crm/?going_cold_days=0")

        assert response.data["going_cold_days"] == 0
        assert isinstance(response.data["going_cold"], list)

    def test_activity_by_team_member(self, auth, precon_manager, crm_data):
        response = auth(precon_manager).get("/api/reports/crm/")

        rows = response.data["activity_by_team_member"]
        assert rows[0]["interactions"] >= 1

    def test_financial_rows_hidden_from_coordinator(self, auth, coordinator, crm_data):
        response = auth(coordinator).get("/api/reports/crm/")

        assert "pipeline_value_by_status" not in response.data
        assert "won_value" not in response.data

    def test_viewer_can_read_reports_but_not_money(self, auth, viewer, crm_data):
        response = auth(viewer).get("/api/reports/crm/")

        assert response.status_code == 200
        assert "won_value" not in response.data


class TestBidReports:
    @pytest.fixture
    def bidding_data(self, db, client_company, sub_company, trade, coordinator, decline_reason):
        project = BiddingProject.objects.create(name="Riverside", client=client_company)
        package = Package.objects.create(project=project, name="Electrical", trade=trade)

        received = Bidder.objects.create(
            package=package,
            company=sub_company,
            owner=coordinator,
            status=Bidder.Status.BID_RECEIVED,
            outreach_attempts=3,
        )
        declined_company = client_company
        Bidder.objects.create(
            package=package,
            company=declined_company,
            owner=coordinator,
            status=Bidder.Status.DECLINED,
            decline_reason=decline_reason,
            outreach_attempts=2,
        )
        return {"project": project, "package": package, "received": received}

    def test_funnel_and_rates(self, auth, precon_manager, bidding_data):
        response = auth(precon_manager).get("/api/reports/bidding/")

        assert response.status_code == 200
        assert response.data["total_bidders"] == 2
        assert response.data["funnel"]["bid_received"] == 1
        assert response.data["funnel"]["declined"] == 1
        assert response.data["total_outreach_attempts"] == 5
        assert response.data["response_rate_percent"] == 100
        assert response.data["attempts_per_received_bid"] == 5.0

    def test_rates_are_null_without_data(self, auth, precon_manager):
        response = auth(precon_manager).get("/api/reports/bidding/")

        # Null rather than 0%, which would read as a failing project.
        assert response.data["response_rate_percent"] is None
        assert response.data["attempts_per_received_bid"] is None

    def test_decline_reason_breakdown(self, auth, precon_manager, bidding_data, decline_reason):
        response = auth(precon_manager).get("/api/reports/bidding/")

        assert response.data["decline_reasons"] == [{"reason": decline_reason.name, "count": 1}]

    def test_filter_by_project(self, auth, precon_manager, bidding_data):
        other = BiddingProject.objects.create(name="Unrelated")

        scoped = auth(precon_manager).get(f"/api/reports/bidding/?project={other.pk}")
        assert scoped.data["total_bidders"] == 0

        in_scope = auth(precon_manager).get(
            f"/api/reports/bidding/?project={bidding_data['project'].pk}"
        )
        assert in_scope.data["total_bidders"] == 2
