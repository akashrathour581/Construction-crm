"""Directory behaviour: one address book, archive instead of delete, audit attribution."""

from __future__ import annotations

import pytest

from apps.core.models import AuditLog
from apps.directory.models import Company, Contact

pytestmark = pytest.mark.django_db


class TestCompanyCrud:
    def test_create_records_the_author(self, auth, precon_manager):
        response = auth(precon_manager).post(
            "/api/companies/",
            {"name": "Coastal HVAC", "company_type": "Subcontractor", "city": "San Jose"},
            format="json",
        )

        assert response.status_code == 201
        company = Company.objects.get(name="Coastal HVAC")
        # Module 25.13 — every write is attributable to a real user.
        assert company.created_by == precon_manager
        assert AuditLog.objects.filter(
            object_type="Company", object_id=str(company.pk), action="created"
        ).exists()

    def test_update_writes_a_diff_to_the_audit_log(self, auth, precon_manager, client_company):
        auth(precon_manager).patch(
            f"/api/companies/{client_company.pk}/", {"relationship": "Preferred"}, format="json"
        )

        entry = AuditLog.objects.filter(object_type="Company", action="updated").first()
        assert entry is not None
        assert entry.changes["relationship"] == {"from": "Prospect", "to": "Preferred"}

    def test_delete_archives_instead_of_destroying(self, auth, owner, client_company):
        response = auth(owner).delete(f"/api/companies/{client_company.pk}/")

        assert response.status_code == 204
        client_company.refresh_from_db()
        # Module 17 — the row survives so its timeline and history do too.
        assert client_company.is_archived is True
        assert client_company.archived_by == owner
        assert Company.all_objects.filter(pk=client_company.pk).exists()

    def test_archiving_the_directory_is_restricted(self, auth, precon_manager, client_company):
        """
        The shared directory is administered by Owner/Admin/Operations, not by every role
        that can edit a company. Editing is broad; removing a shared record is not.
        """
        response = auth(precon_manager).delete(f"/api/companies/{client_company.pk}/")

        assert response.status_code == 403
        client_company.refresh_from_db()
        assert client_company.is_archived is False

    def test_archived_records_are_hidden_then_restorable(self, auth, owner, client_company):
        client = auth(owner)
        client.delete(f"/api/companies/{client_company.pk}/")

        assert client.get("/api/companies/").data["count"] == 0
        assert client.get("/api/companies/?archived=true").data["count"] == 1

        restore = client.post(f"/api/companies/{client_company.pk}/restore/", {}, format="json")
        assert restore.status_code == 200

        client_company.refresh_from_db()
        assert client_company.is_archived is False
        assert client.get("/api/companies/").data["count"] == 1

    def test_search_and_filter(self, auth, precon_manager, client_company, sub_company):
        client = auth(precon_manager)

        assert client.get("/api/companies/?search=voltline").data["count"] == 1
        assert client.get("/api/companies/?company_type=Subcontractor").data["count"] == 1
        assert client.get("/api/companies/?ordering=-name").data["results"][0]["name"] == (
            "Voltline Electrical"
        )

    def test_pagination_shape_matches_the_client(self, auth, precon_manager, client_company):
        response = auth(precon_manager).get("/api/companies/?page_size=1")

        assert set(response.data) >= {"count", "next", "previous", "results"}


class TestContacts:
    def test_promoting_a_primary_demotes_the_previous_one(
        self, auth, precon_manager, client_company, contact
    ):
        second = Contact.objects.create(
            first_name="Sam", last_name="Chen", company=client_company, is_primary=False
        )

        auth(precon_manager).patch(
            f"/api/contacts/{second.pk}/", {"is_primary": True}, format="json"
        )

        contact.refresh_from_db()
        second.refresh_from_db()
        assert second.is_primary is True
        # The unique constraint would otherwise fail; the model demotes the old primary.
        assert contact.is_primary is False

    def test_contact_requires_a_company(self, auth, precon_manager):
        response = auth(precon_manager).post(
            "/api/contacts/", {"first_name": "No", "last_name": "Company"}, format="json"
        )
        assert response.status_code == 400


class TestSharedDirectory:
    def test_directory_merges_companies_and_contacts(
        self, auth, precon_manager, client_company, sub_company, contact
    ):
        response = auth(precon_manager).get("/api/directory/")

        assert response.status_code == 200
        kinds = {row["kind"] for row in response.data["results"]}
        # One list, both record types — the point of Module 2.2.
        assert kinds == {"company", "contact"}
        assert response.data["count"] == 3

    def test_directory_filters_by_kind(self, auth, precon_manager, client_company, contact):
        response = auth(precon_manager).get("/api/directory/?kinds=contact")

        assert {row["kind"] for row in response.data["results"]} == {"contact"}

    def test_global_search_needs_two_characters(self, auth, precon_manager, client_company):
        assert auth(precon_manager).get("/api/directory/search/?search=s").data == []

    def test_global_search_finds_companies(self, auth, precon_manager, client_company):
        results = auth(precon_manager).get("/api/directory/search/?search=summit").data

        assert results[0]["kind"] == "company"
        assert results[0]["href"] == f"/companies/{client_company.pk}"
