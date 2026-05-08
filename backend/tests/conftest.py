"""Pytest configuration and fixtures."""

import asyncio
from typing import AsyncGenerator

import pytest
import pytest_asyncio
from httpx import AsyncClient, ASGITransport

from app.main import app
from app.core.security import hash_password, create_access_token
from app.models.user import User, UserRole, UserLocale


@pytest.fixture(scope="session")
def event_loop():
    """Override default pytest-asyncio event loop to session scope."""
    loop = asyncio.new_event_loop()
    yield loop
    loop.close()


@pytest_asyncio.fixture
async def client() -> AsyncGenerator[AsyncClient, None]:
    """
    Async HTTP client that talks to the FastAPI app in-process
    (no real network call needed).
    """
    async with AsyncClient(
        transport=ASGITransport(app=app), base_url="http://test"
    ) as ac:
        yield ac


@pytest_asyncio.fixture
async def platform_admin_token() -> str:
    """Create a platform admin user in test DB and return an access token."""
    user = User(
        email="admin@test.com",
        hashed_password=hash_password("testpassword"),
        first_name="Admin",
        last_name="User",
        role=UserRole.PLATFORM_ADMIN,
        locale=UserLocale.EN,
    )
    await user.insert()
    token = create_access_token(str(user.id), extra={"role": user.role.value})
    yield token
    await user.delete()


@pytest_asyncio.fixture
async def tenant_user_token(test_tenant) -> str:
    """Create a tenant-scoped buyer user and return an access token."""
    user = User(
        email="buyer@acme.com",
        hashed_password=hash_password("testpassword"),
        first_name="Buyer",
        last_name="User",
        role=UserRole.BUYER,
        tenant_id=str(test_tenant.id),
        locale=UserLocale.EN,
    )
    await user.insert()
    token = create_access_token(str(user.id), extra={"role": user.role.value})
    yield token
    await user.delete()
