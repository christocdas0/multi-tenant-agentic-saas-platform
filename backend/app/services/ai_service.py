"""AI service for the LangGraph product research agent."""

import logging
import uuid
from datetime import datetime, timezone
from typing import Any

from app.schemas.ai import AgentMessage, AgentRunResponse
from app.services.ai_run_service import get_conversation_messages, record_chat_run
from app.services.llm_factory import get_llm_provider

logger = logging.getLogger(__name__)


async def run_product_research_agent(
    prompt: str,
    tenant_id: str | None,
    context: dict[str, Any],
    user_id: str | None = None,
    conversation_id: str | None = None,
) -> AgentRunResponse:
    """Run the current AI research assistant using the configured provider."""

    run_id = str(uuid.uuid4())
    resolved_conversation_id = conversation_id or str(uuid.uuid4())
    messages: list[AgentMessage] = []
    history_messages = await get_conversation_messages(resolved_conversation_id, user_id)

    history_text = "\n".join(
        f"{message.role}: {message.content}"
        for message in history_messages[-10:]
    )

    system_prompt = (
        "You are the Product Research Agent inside a multi-tenant retail SaaS platform. "
        "Answer clearly and practically. If tenant context is provided, use it. "
        "Do not invent tool results or claim database actions happened unless explicitly stated in the prompt."
    )

    provider_prompt = (
        f"Tenant ID: {tenant_id or 'none'}\n"
        f"Context: {context or {}}\n"
        f"Conversation ID: {resolved_conversation_id}\n"
        f"Recent conversation history:\n{history_text or 'No prior history'}\n\n"
        f"User request: {prompt}\n\n"
        "Provide a concise, operations-oriented response for a product research assistant."
    )

    try:
        response_text = await get_llm_provider().generate(provider_prompt, system_prompt=system_prompt)
        messages.append(
            AgentMessage(
                role="assistant",
                content=response_text,
                timestamp=datetime.now(timezone.utc),
            )
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("AI provider invocation failed")
        messages.append(
            AgentMessage(
                role="assistant",
                content=(
                    "The local AI provider is unavailable right now. "
                    "Check that Ollama is running and the configured model is available."
                ),
                timestamp=datetime.now(timezone.utc),
            )
        )
        await record_chat_run(
            run_id=run_id,
            conversation_id=resolved_conversation_id,
            tenant_id=tenant_id,
            user_id=user_id,
            prompt=prompt,
            context=context,
            messages=messages,
            status="failed",
        )
        return AgentRunResponse(
            run_id=run_id,
            conversation_id=resolved_conversation_id,
            messages=messages,
            status="failed",
        )

    await record_chat_run(
        run_id=run_id,
        conversation_id=resolved_conversation_id,
        tenant_id=tenant_id,
        user_id=user_id,
        prompt=prompt,
        context=context,
        messages=messages,
        status="completed",
    )
    return AgentRunResponse(
        run_id=run_id,
        conversation_id=resolved_conversation_id,
        messages=messages,
        status="completed",
    )
