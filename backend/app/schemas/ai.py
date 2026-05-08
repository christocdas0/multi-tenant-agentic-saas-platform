"""Pydantic schemas for AI endpoints."""

from datetime import datetime
from typing import Any

from pydantic import BaseModel, Field


class AgentRunRequest(BaseModel):
    prompt: str
    context: dict[str, Any] = {}
    conversation_id: str | None = None


class AgentMessage(BaseModel):
    role: str   # user | assistant | tool
    content: str
    tool_name: str | None = None
    timestamp: datetime


class AgentRunResponse(BaseModel):
    run_id: str
    conversation_id: str
    messages: list[AgentMessage]
    status: str  # completed | running | failed


class ConversationHistoryResponse(BaseModel):
    conversation_id: str
    messages: list[AgentMessage]


class ProductEnrichmentRequest(BaseModel):
    sku: str = ""
    name: str = ""
    description: str = ""
    category: str = ""
    currency: str = "USD"
    image_url: str | None = None


class ProductEnrichmentSuggestion(BaseModel):
    name: str = ""
    description: str = ""
    category: str = ""
    tags: list[str] = Field(default_factory=list)
    metadata: dict[str, Any] = Field(default_factory=dict)
    rationale: str = ""


class ProductEnrichmentResponse(BaseModel):
    run_id: str
    suggestion: ProductEnrichmentSuggestion
    status: str  # completed | failed
