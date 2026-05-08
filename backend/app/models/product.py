"""Product document model."""

from datetime import datetime, timezone
from typing import Any, Optional

from beanie import Document
from pydantic import Field


class Product(Document):
    """
    Product document.
    Collection: products
    Index: (tenant_id, sku) – unique compound index
    """

    tenant_id: str
    sku: str
    name: str
    description: str = ""
    category: str = ""
    price: float = 0.0
    currency: str = "USD"
    image_url: Optional[str] = None
    tags: list[str] = Field(default_factory=list)

    # Flexible metadata bag (colour, size, fabric type, etc.)
    metadata: dict[str, Any] = Field(default_factory=dict)

    # Embedding vector for AI similarity search
    # Populated by a Celery background task after product creation
    embedding: Optional[list[float]] = None

    is_active: bool = True
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "products"
        indexes = [
            [("tenant_id", 1), ("sku", 1)],  # compound unique index
            "category",
        ]
