"""Authentication contract: the shapes the SPA already expects."""

from __future__ import annotations

import pytest
from rest_framework.test import APIClient

from .conftest import PASSWORD

pytestmark = pytest.mark.django_db


def test_login_returns_tokens_and_user(api: APIClient, owner):
    response = api.post(
        "/api/auth/login/", {"email": owner.email, "password": PASSWORD}, format="json"
    )

    assert response.status_code == 200
    assert set(response.data) == {"access", "refresh", "user"}
    assert response.data["user"]["email"] == owner.email
    assert response.data["user"]["role"] == "Owner"
    # The client renders role-aware UI from this list.
    assert "companies:create" in response.data["user"]["capabilities"]


def test_login_rejects_bad_password_without_revealing_the_account(api: APIClient, owner):
    response = api.post(
        "/api/auth/login/", {"email": owner.email, "password": "wrong-password"}, format="json"
    )

    assert response.status_code == 400
    body = str(response.data)
    assert "No active account" in body
    # Must not distinguish "wrong password" from "no such user".
    assert "password is incorrect" not in body


def test_login_rejects_deactivated_account(api: APIClient, viewer):
    viewer.is_active = False
    viewer.save(update_fields=["is_active"])

    response = api.post(
        "/api/auth/login/", {"email": viewer.email, "password": PASSWORD}, format="json"
    )

    assert response.status_code == 400


def test_refresh_rotates_the_refresh_token(api: APIClient, owner):
    login = api.post(
        "/api/auth/login/", {"email": owner.email, "password": PASSWORD}, format="json"
    )
    original_refresh = login.data["refresh"]

    response = api.post(
        "/api/auth/token/refresh/", {"refresh": original_refresh}, format="json"
    )

    assert response.status_code == 200
    assert response.data["access"]
    # ROTATE_REFRESH_TOKENS is on, so a fresh refresh token comes back.
    assert response.data["refresh"] != original_refresh


def test_logout_blacklists_the_refresh_token(api: APIClient, owner):
    login = api.post(
        "/api/auth/login/", {"email": owner.email, "password": PASSWORD}, format="json"
    )
    refresh = login.data["refresh"]

    assert api.post("/api/auth/logout/", {"refresh": refresh}, format="json").status_code == 200

    replay = api.post("/api/auth/token/refresh/", {"refresh": refresh}, format="json")
    assert replay.status_code == 401


def test_me_requires_authentication(api: APIClient):
    assert api.get("/api/auth/me/").status_code == 401


def test_me_returns_and_updates_the_profile(auth, owner):
    client = auth(owner)

    assert client.get("/api/auth/me/").data["email"] == owner.email

    response = client.patch("/api/auth/me/", {"job_title": "Head of Precon"}, format="json")
    assert response.status_code == 200
    assert response.data["job_title"] == "Head of Precon"


def test_a_user_cannot_promote_themselves(auth, viewer):
    """Role is read-only on the self-service profile endpoint."""
    client = auth(viewer)

    response = client.patch("/api/auth/me/", {"role": "Owner"}, format="json")

    viewer.refresh_from_db()
    assert response.status_code == 200
    assert viewer.role == "Viewer"
