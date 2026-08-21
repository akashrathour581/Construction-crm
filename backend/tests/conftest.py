from __future__ import annotations

import pytest
from django.contrib.auth import get_user_model
from rest_framework.test import APIClient

from apps.bidding.models import DeclineReason
from apps.directory.models import Company, Contact, Trade

User = get_user_model()

PASSWORD = "Test1234!pass"


def make_user(email: str, role: str, **extra):
    return User.objects.create_user(
        email=email,
        password=PASSWORD,
        first_name=extra.pop("first_name", "Test"),
        last_name=extra.pop("last_name", role.split()[0]),
        role=role,
        **extra,
    )


@pytest.fixture
def api():
    return APIClient()


@pytest.fixture
def owner(db):
    return make_user("owner@test.local", "Owner", first_name="Olivia", last_name="Owner")


@pytest.fixture
def precon_manager(db):
    return make_user("precon@test.local", "Preconstruction Manager")


@pytest.fixture
def coordinator(db):
    return make_user("coord@test.local", "Preconstruction Coordinator")


@pytest.fixture
def estimator(db):
    return make_user("estimator@test.local", "Estimator")


@pytest.fixture
def viewer(db):
    return make_user("viewer@test.local", "Viewer")


@pytest.fixture
def auth(api):
    """Authenticate the shared client as a given user and return the client."""

    def _auth(user):
        api.force_authenticate(user=user)
        return api

    return _auth


@pytest.fixture
def trade(db):
    return Trade.objects.create(name="Electrical", slug="electrical", sort_order=10)


@pytest.fixture
def decline_reason(db):
    return DeclineReason.objects.create(name="Too busy", sort_order=10)


@pytest.fixture
def client_company(db, owner):
    return Company.objects.create(
        name="Summit Property Group",
        company_type=Company.Type.CLIENT,
        city="San Francisco",
        state="CA",
        owner=owner,
    )


@pytest.fixture
def sub_company(db, trade):
    company = Company.objects.create(
        name="Voltline Electrical",
        company_type=Company.Type.SUBCONTRACTOR,
        city="Oakland",
        state="CA",
    )
    company.trades.add(trade)
    return company


@pytest.fixture
def contact(db, client_company):
    return Contact.objects.create(
        first_name="Alex",
        last_name="Wilson",
        company=client_company,
        job_title="Project Executive",
        email="alex@summit.test",
        is_primary=True,
    )
