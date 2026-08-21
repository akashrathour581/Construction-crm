"""CRM business rules (Modules 2–5 and the matching rules in Module 25)."""

from __future__ import annotations

from datetime import timedelta

import pytest
from django.utils import timezone

from apps.crm.models import Interaction, Opportunity, Proposal, Task

pytestmark = pytest.mark.django_db


@pytest.fixture
def opportunity(db, client_company, contact, precon_manager):
    return Opportunity.objects.create(
        name="Riverside Medical Center",
        company=client_company,
        primary_contact=contact,
        status=Opportunity.Status.ESTIMATING,
        estimated_value=4_500_000,
        proposal_value=4_250_000,
        assigned_to=precon_manager,
        location="San Francisco, CA",
    )


class TestOpportunities:
    def test_open_opportunity_without_a_task_is_flagged(self, auth, precon_manager, opportunity):
        """Module 25.1 — the CRM home has to surface pursuits nobody has scheduled."""
        response = auth(precon_manager).get(f"/api/opportunities/{opportunity.pk}/")

        assert response.data["needs_follow_up"] is True

    def test_scheduling_a_task_clears_the_flag(self, auth, precon_manager, opportunity):
        Task.objects.create(
            title="Call the owner rep",
            assigned_to=precon_manager,
            due_date=timezone.localdate() + timedelta(days=2),
            opportunity=opportunity,
            company=opportunity.company,
        )

        response = auth(precon_manager).get(f"/api/opportunities/{opportunity.pk}/")

        assert response.data["needs_follow_up"] is False
        assert response.data["next_follow_up_date"] is not None

    def test_needs_follow_up_filter(self, auth, precon_manager, opportunity):
        response = auth(precon_manager).get("/api/opportunities/?needs_follow_up=true")
        assert response.data["count"] == 1

        Task.objects.create(
            title="Chase",
            assigned_to=precon_manager,
            due_date=timezone.localdate(),
            opportunity=opportunity,
        )
        response = auth(precon_manager).get("/api/opportunities/?needs_follow_up=true")
        assert response.data["count"] == 0

    def test_closing_a_pursuit_requires_a_reason(self, auth, precon_manager, opportunity):
        response = auth(precon_manager).post(
            f"/api/opportunities/{opportunity.pk}/change_status/",
            {"status": "Lost"},
            format="json",
        )

        assert response.status_code == 400
        assert "outcome_reason" in response.data

    def test_status_change_writes_a_timeline_entry(self, auth, precon_manager, opportunity):
        response = auth(precon_manager).post(
            f"/api/opportunities/{opportunity.pk}/change_status/",
            {"status": "Submitted", "note": "Proposal handed over at the site walk."},
            format="json",
        )

        assert response.status_code == 200
        entry = Interaction.objects.get(opportunity=opportunity, interaction_type="Status Change")
        assert entry.status_from == "Estimating"
        assert entry.status_to == "Submitted"
        assert entry.is_system_generated is True
        assert entry.logged_by == precon_manager

    def test_contact_must_belong_to_the_company(self, auth, precon_manager, sub_company, contact):
        response = auth(precon_manager).post(
            "/api/opportunities/",
            {
                "name": "Mismatched",
                "company": sub_company.pk,
                "primary_contact": contact.pk,
                "status": "New Lead",
            },
            format="json",
        )

        assert response.status_code == 400
        assert "primary_contact" in response.data


class TestFinancialMasking:
    def test_values_hidden_from_roles_without_capability(self, auth, coordinator, opportunity):
        """Module 25.8 — a coordinator must not read the estimate."""
        response = auth(coordinator).get(f"/api/opportunities/{opportunity.pk}/")

        assert response.status_code == 200
        assert "estimated_value" not in response.data
        assert "proposal_value" not in response.data

    def test_values_visible_to_roles_with_capability(self, auth, precon_manager, opportunity):
        response = auth(precon_manager).get(f"/api/opportunities/{opportunity.pk}/")

        assert response.data["estimated_value"] == "4500000.00"

    def test_masking_applies_to_list_responses_too(self, auth, coordinator, opportunity):
        response = auth(coordinator).get("/api/opportunities/")

        assert "estimated_value" not in response.data["results"][0]


class TestInteractions:
    def test_logging_against_an_opportunity_fills_in_the_company(
        self, auth, precon_manager, opportunity
    ):
        response = auth(precon_manager).post(
            "/api/interactions/",
            {
                "interaction_type": "Phone Call",
                "subject": "Discovery call",
                "opportunity": opportunity.pk,
            },
            format="json",
        )

        assert response.status_code == 201
        interaction = Interaction.objects.get(pk=response.data["id"])
        # The entry has to appear on the company timeline as well.
        assert interaction.company_id == opportunity.company_id
        assert interaction.logged_by == precon_manager

    def test_interaction_needs_at_least_one_link(self, auth, precon_manager):
        response = auth(precon_manager).post(
            "/api/interactions/",
            {"interaction_type": "Internal Note", "subject": "Floating note"},
            format="json",
        )
        assert response.status_code == 400

    def test_logging_updates_last_contacted_stamps(self, auth, precon_manager, opportunity):
        auth(precon_manager).post(
            "/api/interactions/",
            {"interaction_type": "Email", "subject": "Sent drawings", "opportunity": opportunity.pk},
            format="json",
        )

        opportunity.company.refresh_from_db()
        assert opportunity.company.last_interaction_at is not None

    def test_system_entries_cannot_be_edited(self, auth, precon_manager, opportunity):
        auth(precon_manager).post(
            f"/api/opportunities/{opportunity.pk}/change_status/",
            {"status": "Submitted"},
            format="json",
        )
        entry = Interaction.objects.get(interaction_type="Status Change")

        response = auth(precon_manager).patch(
            f"/api/interactions/{entry.pk}/", {"subject": "Rewritten"}, format="json"
        )

        assert response.status_code == 403

    def test_timeline_filters_by_record(self, auth, precon_manager, opportunity, client_company):
        auth(precon_manager).post(
            "/api/interactions/",
            {"interaction_type": "Meeting", "subject": "Site walk", "opportunity": opportunity.pk},
            format="json",
        )

        by_opportunity = auth(precon_manager).get(
            f"/api/interactions/?opportunity={opportunity.pk}"
        )
        by_company = auth(precon_manager).get(f"/api/interactions/?company={client_company.pk}")

        assert by_opportunity.data["count"] == 1
        assert by_company.data["count"] == 1


class TestTasks:
    @pytest.fixture
    def my_tasks(self, precon_manager, coordinator, client_company):
        today = timezone.localdate()
        Task.objects.create(
            title="Overdue call", assigned_to=precon_manager, due_date=today - timedelta(days=3),
            company=client_company,
        )
        Task.objects.create(
            title="Due today", assigned_to=precon_manager, due_date=today, company=client_company
        )
        Task.objects.create(
            title="Next week", assigned_to=precon_manager, due_date=today + timedelta(days=3),
            company=client_company,
        )
        Task.objects.create(
            title="Someone else's", assigned_to=coordinator, due_date=today, company=client_company
        )
        return Task.objects.all()

    def test_my_tasks_defaults_to_the_caller(self, auth, precon_manager, my_tasks):
        response = auth(precon_manager).get("/api/tasks/")

        assert response.data["count"] == 3

    def test_buckets(self, auth, precon_manager, my_tasks):
        client = auth(precon_manager)

        assert client.get("/api/tasks/?bucket=overdue").data["count"] == 1
        assert client.get("/api/tasks/?bucket=today").data["count"] == 1
        assert client.get("/api/tasks/?bucket=upcoming").data["count"] == 1

    def test_counts_endpoint(self, auth, precon_manager, my_tasks):
        counts = auth(precon_manager).get("/api/tasks/counts/").data

        assert counts["overdue"] == 1
        assert counts["today"] == 1
        assert counts["open"] == 3

    def test_team_scope_requires_team_visibility(self, auth, precon_manager, estimator, my_tasks):
        # A manager may look across the team…
        assert auth(precon_manager).get("/api/tasks/?scope=team").data["count"] == 4
        # …an estimator may not.
        assert auth(estimator).get("/api/tasks/?scope=team").status_code == 403

    def test_complete_records_who_and_when(self, auth, precon_manager, my_tasks):
        task = Task.objects.filter(assigned_to=precon_manager).first()

        response = auth(precon_manager).post(
            f"/api/tasks/{task.pk}/complete/", {"outcome": "Spoke with the estimator."}, format="json"
        )

        assert response.status_code == 200
        task.refresh_from_db()
        assert task.status == Task.Status.COMPLETED
        assert task.completed_by == precon_manager
        assert task.completed_at is not None

    def test_complete_can_chain_the_next_follow_up(self, auth, precon_manager, my_tasks):
        task = Task.objects.filter(assigned_to=precon_manager).first()
        next_date = timezone.localdate() + timedelta(days=7)

        auth(precon_manager).post(
            f"/api/tasks/{task.pk}/complete/",
            {"outcome": "Call again next week", "next_due_date": str(next_date)},
            format="json",
        )

        assert Task.objects.filter(status=Task.Status.OPEN, due_date=next_date).exists()

    def test_completing_twice_is_rejected(self, auth, precon_manager, my_tasks):
        task = Task.objects.filter(assigned_to=precon_manager).first()
        client = auth(precon_manager)
        client.post(f"/api/tasks/{task.pk}/complete/", {}, format="json")

        response = client.post(f"/api/tasks/{task.pk}/complete/", {}, format="json")
        assert response.status_code == 400

    def test_reschedule_and_reassign(self, auth, precon_manager, coordinator, my_tasks):
        task = Task.objects.filter(assigned_to=precon_manager).first()
        client = auth(precon_manager)
        new_date = timezone.localdate() + timedelta(days=10)

        assert client.post(
            f"/api/tasks/{task.pk}/reschedule/", {"due_date": str(new_date)}, format="json"
        ).status_code == 200
        assert client.post(
            f"/api/tasks/{task.pk}/reassign/", {"assigned_to": coordinator.pk}, format="json"
        ).status_code == 200

        task.refresh_from_db()
        assert task.due_date == new_date
        assert task.assigned_to == coordinator

    def test_viewer_cannot_complete_a_task(self, auth, viewer, precon_manager, my_tasks):
        task = Task.objects.filter(assigned_to=precon_manager).first()

        response = auth(viewer).post(f"/api/tasks/{task.pk}/complete/", {}, format="json")
        assert response.status_code == 403


class TestProposals:
    def test_aging_flag_after_the_threshold(self, auth, precon_manager, opportunity):
        fresh = Proposal.objects.create(
            opportunity=opportunity, amount=100, sent_date=timezone.localdate()
        )
        stale = Proposal.objects.create(
            opportunity=opportunity,
            amount=200,
            sent_date=timezone.localdate() - timedelta(days=20),
        )

        assert fresh.is_aging is False
        # Module 25.2 — pending and 14+ days old.
        assert stale.is_aging is True

    def test_aging_filter(self, auth, precon_manager, opportunity):
        Proposal.objects.create(
            opportunity=opportunity, amount=200, sent_date=timezone.localdate() - timedelta(days=20)
        )
        Proposal.objects.create(
            opportunity=opportunity, amount=100, sent_date=timezone.localdate()
        )

        response = auth(precon_manager).get("/api/proposals/?aging=true")
        assert response.data["count"] == 1

    def test_won_proposal_is_not_aging(self, opportunity):
        proposal = Proposal.objects.create(
            opportunity=opportunity,
            amount=200,
            sent_date=timezone.localdate() - timedelta(days=60),
            outcome=Proposal.Outcome.WON,
        )
        assert proposal.is_aging is False

    def test_creating_a_proposal_logs_it_on_the_timeline(self, auth, precon_manager, opportunity):
        auth(precon_manager).post(
            "/api/proposals/",
            {
                "opportunity": opportunity.pk,
                "amount": "4250000.00",
                "sent_date": str(timezone.localdate()),
            },
            format="json",
        )

        assert Interaction.objects.filter(
            opportunity=opportunity, interaction_type="Proposal Sent"
        ).exists()

    def test_amount_hidden_without_financial_capability(self, auth, coordinator, opportunity):
        Proposal.objects.create(
            opportunity=opportunity, amount=200, sent_date=timezone.localdate()
        )

        response = auth(coordinator).get("/api/proposals/")
        assert "amount" not in response.data["results"][0]
