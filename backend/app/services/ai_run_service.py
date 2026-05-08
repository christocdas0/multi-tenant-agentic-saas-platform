"""Persistence helpers for AI run tracking."""

from datetime import datetime, timezone
from typing import Any

from app.core.config import settings
from app.models.ai_run import AIRun, AIRunFeature, AIRunStatus
from app.schemas.ai import AgentMessage, ProductEnrichmentSuggestion


def _provider_name() -> str:
    return settings.LLM_PROVIDER.lower().strip()


def _model_name() -> str:
    if _provider_name() == "ollama":
        return settings.OLLAMA_MODEL
    return "unknown"


async def record_chat_run(
    *,
    run_id: str,
    tenant_id: str | None,
    user_id: str | None,
    prompt: str,
    context: dict[str, Any],
    messages: list[AgentMessage],
    status: str,
    conversation_id: str | None = None,
) -> None:
    stored_messages = [
        AgentMessage(
            role="user",
            content=prompt,
            timestamp=datetime.now(timezone.utc),
        ),
        *messages,
    ]

    await AIRun(
        run_id=run_id,
        conversation_id=conversation_id,
        feature_name=AIRunFeature.CHAT,
        status=AIRunStatus(status),
        tenant_id=tenant_id,
        user_id=user_id,
        provider=_provider_name(),
        model_name=_model_name(),
        prompt_summary=prompt[:280],
        request_payload={"prompt": prompt, "context": context},
        response_payload={"message_count": len(stored_messages)},
        messages=[message.model_dump(mode="json") for message in stored_messages],
    ).insert()


async def record_product_enrichment_run(
    *,
    run_id: str,
    tenant_id: str | None,
    user_id: str | None,
    request_payload: dict[str, Any],
    suggestion: ProductEnrichmentSuggestion,
    status: str,
) -> None:
    await AIRun(
        run_id=run_id,
        feature_name=AIRunFeature.PRODUCT_ENRICHMENT,
        status=AIRunStatus(status),
        tenant_id=tenant_id,
        user_id=user_id,
        provider=_provider_name(),
        model_name=_model_name(),
        prompt_summary=(request_payload.get("name") or request_payload.get("description") or "")[:280],
        request_payload=request_payload,
        response_payload=suggestion.model_dump(mode="json"),
        updated_at=datetime.now(timezone.utc),
    ).insert()


async def get_conversation_messages(conversation_id: str, user_id: str | None) -> list[AgentMessage]:
    """Load stored messages for a conversation in chronological order."""
    query = AIRun.find(AIRun.conversation_id == conversation_id)
    if user_id:
        query = query.find(AIRun.user_id == user_id)

    runs = await query.sort("created_at").to_list()
    messages: list[AgentMessage] = []

    for run in runs:
        for raw_message in run.messages:
            messages.append(AgentMessage.model_validate(raw_message))

    return messages