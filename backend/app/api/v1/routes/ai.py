"""AI agent routes."""

from typing import Annotated

from fastapi import APIRouter, Depends

from app.core.dependencies import CurrentUser, require_roles
from app.models.user import UserRole
from app.schemas.ai import (
    AgentRunRequest,
    ConversationHistoryResponse,
    AgentRunResponse,
    ProductEnrichmentRequest,
    ProductEnrichmentResponse,
)
from app.services.product_enrichment_service import enrich_product_draft
from app.services.ai_service import run_product_research_agent
from app.services.ai_run_service import get_conversation_messages

router = APIRouter(prefix="/ai", tags=["AI Agent"])

PlatformAdminUser = Annotated[CurrentUser, Depends(require_roles(UserRole.PLATFORM_ADMIN))]


@router.post("/run", response_model=AgentRunResponse, summary="Run the product research agent")
async def run_agent(
    body: AgentRunRequest,
    current_user: PlatformAdminUser,
):
    """
    Invoke the LangGraph ProductResearchAgent with a user prompt.

    The agent can use these tools:
    - web_search: DuckDuckGo / SerpAPI product research
    - db_product_lookup: Query the tenant's product catalogue
    - image_classify: Classify an image URL using a vision model

    Returns the full message thread including tool call messages.

    Implementation note: For real-time streaming, replace this endpoint with
    a WebSocket or SSE endpoint that yields chunks as the agent runs:
        async for chunk in agent.astream(input):
            yield f"data: {chunk}\\n\\n"
    """
    result = await run_product_research_agent(
        prompt=body.prompt,
        tenant_id=current_user.tenant_id,
        context=body.context or {},
        user_id=str(current_user.id),
        conversation_id=body.conversation_id,
    )
    return result


@router.get(
    "/conversations/{conversation_id}",
    response_model=ConversationHistoryResponse,
    summary="Load persisted chat history for a conversation",
)
async def get_conversation_history(
    conversation_id: str,
    current_user: PlatformAdminUser,
):
    messages = await get_conversation_messages(conversation_id, str(current_user.id))
    return ConversationHistoryResponse(conversation_id=conversation_id, messages=messages)


@router.post(
    "/product-enrichment",
    response_model=ProductEnrichmentResponse,
    summary="Generate local AI suggestions for a product draft",
)
async def generate_product_enrichment(
    body: ProductEnrichmentRequest,
    current_user: PlatformAdminUser,
):
    """Return structured product enrichment suggestions for the current tenant scope."""
    return await enrich_product_draft(body=body, tenant_id=current_user.tenant_id, user_id=str(current_user.id))
