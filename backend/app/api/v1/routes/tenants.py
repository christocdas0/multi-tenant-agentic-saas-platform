"""
Tenant management routes (platform_admin only).
"""

import math
from typing import Annotated

from fastapi import APIRouter, Depends, HTTPException, Query, status

from app.core.dependencies import require_roles
from app.models.tenant import Tenant
from app.models.user import UserRole
from app.schemas.tenant import PaginatedTenantResponse, TenantCreate, TenantResponse

router = APIRouter(prefix="/tenants", tags=["Tenants"])

PlatformAdmin = Annotated[None, Depends(require_roles(UserRole.PLATFORM_ADMIN))]


def _tenant_to_response(t: Tenant) -> TenantResponse:
    return TenantResponse(
        id=str(t.id),
        name=t.name,
        slug=t.slug,
        plan=t.plan.value,
        is_active=t.is_active,
        created_at=t.created_at,
    )


@router.get("", response_model=PaginatedTenantResponse)
async def list_tenants(
    _: PlatformAdmin,
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=20, ge=1, le=100),
):
    total = await Tenant.count()
    skip = (page - 1) * page_size
    tenants = await Tenant.find_all().skip(skip).limit(page_size).to_list()

    return PaginatedTenantResponse(
        items=[_tenant_to_response(t) for t in tenants],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=math.ceil(total / page_size) if total else 1,
    )


@router.post("", response_model=TenantResponse, status_code=status.HTTP_201_CREATED)
async def create_tenant(_: PlatformAdmin, body: TenantCreate):
    existing = await Tenant.find_one(Tenant.slug == body.slug)
    if existing:
        raise HTTPException(status_code=409, detail=f"Slug '{body.slug}' already taken")

    tenant = Tenant(**body.model_dump())
    await tenant.insert()
    return _tenant_to_response(tenant)


@router.patch("/{tenant_id}/deactivate", response_model=TenantResponse)
async def deactivate_tenant(_: PlatformAdmin, tenant_id: str):
    tenant = await Tenant.get(tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")

    if not tenant.is_active:
        raise HTTPException(status_code=409, detail="Tenant is already inactive")

    tenant.is_active = False
    await tenant.save()
    return _tenant_to_response(tenant)


@router.patch("/{tenant_id}/reactivate", response_model=TenantResponse)
async def reactivate_tenant(_: PlatformAdmin, tenant_id: str):
    tenant = await Tenant.get(tenant_id)
    if not tenant:
        raise HTTPException(status_code=404, detail="Tenant not found")

    if tenant.is_active:
        raise HTTPException(status_code=409, detail="Tenant is already active")

    tenant.is_active = True
    await tenant.save()
    return _tenant_to_response(tenant)
