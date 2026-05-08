"""Pydantic schemas for Product endpoints."""

from typing import Any, Optional
from datetime import datetime
from pydantic import BaseModel, Field


class ProductCreate(BaseModel):
    sku: str
    name: str
    description: str = ""
    category: str = ""
    price: float = Field(ge=0)
    currency: str = "USD"
    image_url: Optional[str] = None
    tags: list[str] = []
    metadata: dict[str, Any] = {}


class ProductUpdate(BaseModel):
    name: Optional[str] = None
    description: Optional[str] = None
    category: Optional[str] = None
    price: Optional[float] = Field(default=None, ge=0)
    currency: Optional[str] = None
    image_url: Optional[str] = None
    tags: Optional[list[str]] = None
    metadata: Optional[dict[str, Any]] = None


class ProductResponse(BaseModel):
    id: str
    tenant_id: str
    sku: str
    name: str
    description: str
    category: str
    price: float
    currency: str
    image_url: Optional[str]
    tags: list[str]
    metadata: dict[str, Any]
    created_at: datetime
    updated_at: datetime

    model_config = {"from_attributes": True}


class PaginatedProductResponse(BaseModel):
    items: list[ProductResponse]
    total: int
    page: int
    page_size: int
    total_pages: int
