"""Tests for auth endpoints."""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_login_success(client: AsyncClient):
    """Login with valid credentials returns tokens and user info."""
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@test.com", "password": "testpassword"},
    )
    assert response.status_code == 200
    data = response.json()
    assert "access_token" in data
    assert "refresh_token" in data
    assert data["user"]["role"] == "platform_admin"


@pytest.mark.asyncio
async def test_login_wrong_password(client: AsyncClient):
    """Wrong password returns 401 – same error as wrong email (prevent enumeration)."""
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "admin@test.com", "password": "wrongpassword"},
    )
    assert response.status_code == 401
    assert response.json()["detail"] == "Invalid email or password"


@pytest.mark.asyncio
async def test_login_unknown_email(client: AsyncClient):
    """Unknown email returns same 401 to prevent user enumeration."""
    response = await client.post(
        "/api/v1/auth/login",
        json={"email": "unknown@test.com", "password": "anypassword"},
    )
    assert response.status_code == 401


@pytest.mark.asyncio
async def test_get_me_requires_auth(client: AsyncClient):
    """Accessing /users/me without a token returns 403."""
    response = await client.get("/api/v1/users/me")
    assert response.status_code == 403


@pytest.mark.asyncio
async def test_get_me_with_token(client: AsyncClient, platform_admin_token: str):
    """Authenticated request returns user profile."""
    response = await client.get(
        "/api/v1/users/me",
        headers={"Authorization": f"Bearer {platform_admin_token}"},
    )
    assert response.status_code == 200
    assert response.json()["email"] == "admin@test.com"
