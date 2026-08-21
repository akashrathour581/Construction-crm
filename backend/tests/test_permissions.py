"""
Server-side authorisation (Module 16 and Module 25.8–25.10).

These tests exist because the spec is explicit that frontend checks are not enough: the
API must refuse the request even when the client sends it anyway.
"""

from __future__ import annotations

import pytest

from apps.core.permissions import (
    capabilities_for_role,
    can_view_confidential,
    can_view_financials,
    has_capability,
)

pytestmark = pytest.mark.django_db


class TestCapabilityMatrix:
    def test_owner_has_everything(self, owner):
        assert has_capability(owner, "companies:create")
        assert has_capability(owner, "roles:manage")
        assert has_capability(owner, "financial:view")

    def test_admin_cannot_manage_roles(self, db):
        from .conftest import make_user

        admin = make_user("admin@test.local", "Admin")
        assert has_capability(admin, "users:manage")
        # Deny beats the `*:*` grant.
        assert not has_capability(admin, "roles:manage")

    def test_viewer_is_read_only(self, viewer):
        assert has_capability(viewer, "companies:view")
        assert not has_capability(viewer, "companies:create")
        assert not has_capability(viewer, "companies:edit")
        assert not has_capability(viewer, "companies:archive")

    def test_viewer_cannot_see_financial_or_confidential(self, viewer):
        # `*:view` must not leak these through the wildcard.
        assert not can_view_financials(viewer)
        assert not can_view_confidential(viewer)

    def test_coordinator_manages_bidders_but_not_money(self, coordinator):
        assert has_capability(coordinator, "bidders:create")
        assert has_capability(coordinator, "bidders:edit")
        assert not can_view_financials(coordinator)

    def test_precon_manager_sees_money_and_confidential(self, precon_manager):
        assert can_view_financials(precon_manager)
        assert can_view_confidential(precon_manager)

    def test_capabilities_for_role_excludes_denied(self):
        viewer_caps = capabilities_for_role("Viewer")
        assert "companies:view" in viewer_caps
        assert "financial:view" not in viewer_caps
        assert "data:export" not in viewer_caps

    def test_anonymous_has_nothing(self):
        assert not has_capability(None, "companies:view")


class TestEndpointEnforcement:
    def test_viewer_cannot_create_a_company(self, auth, viewer):
        response = auth(viewer).post(
            "/api/companies/", {"name": "Should Not Exist", "company_type": "Client"}, format="json"
        )
        assert response.status_code == 403

    def test_viewer_cannot_edit_a_company(self, auth, viewer, client_company):
        response = auth(viewer).patch(
            f"/api/companies/{client_company.pk}/", {"name": "Renamed"}, format="json"
        )
        assert response.status_code == 403
        client_company.refresh_from_db()
        assert client_company.name == "Summit Property Group"

    def test_viewer_cannot_archive_a_company(self, auth, viewer, client_company):
        response = auth(viewer).delete(f"/api/companies/{client_company.pk}/")
        assert response.status_code == 403

    def test_viewer_can_read(self, auth, viewer, client_company):
        response = auth(viewer).get("/api/companies/")
        assert response.status_code == 200
        assert response.data["count"] == 1

    def test_coordinator_can_create_a_company(self, auth, coordinator):
        response = auth(coordinator).post(
            "/api/companies/",
            {"name": "Baylight Electrical", "company_type": "Subcontractor"},
            format="json",
        )
        assert response.status_code == 201

    def test_unauthenticated_requests_are_rejected(self, api, client_company):
        assert api.get("/api/companies/").status_code == 401

    def test_audit_log_is_restricted_to_user_managers(self, auth, coordinator, owner):
        assert auth(coordinator).get("/api/audit/").status_code == 403
        assert auth(owner).get("/api/audit/").status_code == 200


class TestConfidentialFieldMasking:
    def test_confidential_notes_hidden_without_capability(
        self, auth, coordinator, client_company
    ):
        client_company.confidential_notes = "Owner is shopping the job to two others."
        client_company.save(update_fields=["confidential_notes"])

        response = auth(coordinator).get(f"/api/companies/{client_company.pk}/")

        assert response.status_code == 200
        assert "confidential_notes" not in response.data

    def test_confidential_notes_visible_with_capability(
        self, auth, precon_manager, client_company
    ):
        client_company.confidential_notes = "Owner is shopping the job to two others."
        client_company.save(update_fields=["confidential_notes"])

        response = auth(precon_manager).get(f"/api/companies/{client_company.pk}/")

        assert response.data["confidential_notes"].startswith("Owner is shopping")
