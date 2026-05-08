"""AI run tracking document model."""

from datetime import datetime, timezone
from enum import Enum
from typing import Any, Optional

from beanie import Document
from pydantic import Field


class AIRunFeature(str, Enum):
    CHAT = "chat"
    PRODUCT_ENRICHMENT = "product_enrichment"


class AIRunStatus(str, Enum):
    COMPLETED = "completed"
    FAILED = "failed"
    RUNNING = "running"


class AIRun(Document):
    """Persisted record for AI interactions and workflow outputs."""

    run_id: str
    conversation_id: Optional[str] = None
    feature_name: AIRunFeature
    status: AIRunStatus
    tenant_id: Optional[str] = None
    user_id: Optional[str] = None
    provider: str
    model_name: str
    prompt_summary: str = ""
    request_payload: dict[str, Any] = Field(default_factory=dict)
    response_payload: dict[str, Any] = Field(default_factory=dict)
    messages: list[dict[str, Any]] = Field(default_factory=list)
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    updated_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

    class Settings:
        name = "ai_runs"
        indexes = ["run_id", "conversation_id", "tenant_id", "feature_name", "created_at"]