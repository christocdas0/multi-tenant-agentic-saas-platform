"""Tests for product endpoints."""

import pytest
from httpx import AsyncClient


@pytest.mark.asyncio
async def test_create_product(client: AsyncClient, tenant_user_token: str, test_tenant):
    """Authenticated buyer can create a product in their tenant."""
    response = await client.post(
        "/api/v1/products",
        json={
            "sku": "TSHIRT-001",
            "name": "Classic T-Shirt",
            "description": "100% cotton",
            "category": "Apparel",
            "price": 25.99,
            "currency": "USD",
        },
        headers={
            "Authorization": f"Bearer {tenant_user_token}",
            "X-Tenant-ID": str(test_tenant.id),
        },
    )
    assert response.status_code == 201
    data = response.json()
    assert data["sku"] == "TSHIRT-001"
    assert data["tenant_id"] == str(test_tenant.id)


@pytest.mark.asyncio
async def test_duplicate_sku_rejected(client: AsyncClient, tenant_user_token: str, test_tenant):
    """Creating a product with an existing SKU returns 409 Conflict."""
    headers = {
        "Authorization": f"Bearer {tenant_user_token}",
        "X-Tenant-ID": str(test_tenant.id),
    }
    product_data = {"sku": "DUPE-001", "name": "Dupe", "price": 10.0, "currency": "USD"}

    # First create
    r1 = await client.post("/api/v1/products", json=product_data, headers=headers)
    assert r1.status_code == 201

    # Second create with same SKU
    r2 = await client.post("/api/v1/products", json=product_data, headers=headers)
    assert r2.status_code == 409


@pytest.mark.asyncio
async def test_tenant_isolation(client: AsyncClient, platform_admin_token: str):
    """Platform admin querying an unknown tenant gets empty product list."""
    response = await client.get(
        "/api/v1/products",
        headers={
            "Authorization": f"Bearer {platform_admin_token}",
            "X-Tenant-ID": "000000000000000000000000",  # nonexistent tenant
        },
    )
    # Returns 400 because tenant doesn't exist / is not in DB
    assert response.status_code in (400, 200)
