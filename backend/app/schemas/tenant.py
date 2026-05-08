"""Pydantic schemas for Tenant endpoints."""

from datetime import datetime
from typing import Any
from pydantic import BaseModel


class TenantCreate(BaseModel):
    name: str
    slug: str
    plan: str = "starter"
    settings: dict[str, Any] = {}


class TenantResponse(BaseModel):
    id: str
    name: str
    slug: str
    plan: str
    is_active: bool
    created_at: datetime

    model_config = {"from_attributes": True}


class PaginatedTenantResponse(BaseModel):
    items: list[TenantResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
