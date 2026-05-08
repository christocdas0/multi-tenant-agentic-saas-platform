"""Tenant document model."""

from datetime import datetime, timezone
from enum import Enum
from typing import Optional

from beanie import Document, Indexed
from pydantic import Field


class TenantPlan(str, Enum):
    STARTER = "starter"
    PROFESSIONAL = "professional"
    ENTERPRISE = "enterprise"


class Tenant(Document):
    """
    Tenant document.
    Collection: tenants
    """

    name: str
    slug: Indexed(str, unique=True)  # type: ignore[valid-type]
    plan: TenantPlan = TenantPlan.STARTER
    is_active: bool = True
    settings: dict = Field(default_factory=dict)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "tenants"
