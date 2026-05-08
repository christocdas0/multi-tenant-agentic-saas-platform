"""Product enrichment workflow using the configured local LLM provider."""

import json
import logging
import re
import uuid
from datetime import datetime, timezone

from app.schemas.ai import (
    ProductEnrichmentRequest,
    ProductEnrichmentResponse,
    ProductEnrichmentSuggestion,
)
from app.services.ai_run_service import record_product_enrichment_run
from app.services.llm_factory import get_llm_provider

logger = logging.getLogger(__name__)


def _extract_json_payload(text: str) -> dict:
    """Extract the first JSON object from a model response."""
    cleaned = text.strip()
    fenced_match = re.search(r"```(?:json)?\s*(\{.*\})\s*```", cleaned, re.DOTALL)
    if fenced_match:
        cleaned = fenced_match.group(1)

    start = cleaned.find("{")
    end = cleaned.rfind("}")
    if start == -1 or end == -1 or start >= end:
        raise ValueError("Model response did not contain a JSON object")

    return json.loads(cleaned[start : end + 1])


def _fallback_suggestion(body: ProductEnrichmentRequest) -> ProductEnrichmentSuggestion:
    """Return a safe fallback suggestion when model output is unusable."""
    return ProductEnrichmentSuggestion(
        name=body.name.strip(),
        description=body.description.strip(),
        category=body.category.strip(),
        tags=[],
        metadata={},
        rationale="AI output could not be parsed, so the original product details were kept.",
    )


async def enrich_product_draft(
    body: ProductEnrichmentRequest,
    tenant_id: str | None,
    user_id: str | None = None,
) -> ProductEnrichmentResponse:
    """Generate structured product enrichment suggestions using the configured LLM."""
    run_id = str(uuid.uuid4())
    provider = get_llm_provider()

    system_prompt = (
        "You are a retail catalogue enrichment assistant. "
        "Return only valid JSON with no markdown, no code fences, and no explanatory text outside JSON."
    )

    prompt = (
        "Enrich the following product draft for a multi-tenant retail SaaS platform.\n"
        f"Tenant ID: {tenant_id or 'none'}\n"
        f"SKU: {body.sku or 'not provided'}\n"
        f"Name: {body.name or 'not provided'}\n"
        f"Description: {body.description or 'not provided'}\n"
        f"Category: {body.category or 'not provided'}\n"
        f"Currency: {body.currency or 'USD'}\n"
        f"Image URL: {body.image_url or 'not provided'}\n\n"
        "Return JSON in this exact shape:\n"
        "{\n"
        '  "name": "string",\n'
        '  "description": "string",\n'
        '  "category": "string",\n'
        '  "tags": ["string"],\n'
        '  "metadata": {"audience": "string", "style": "string"},\n'
        '  "rationale": "short explanation"\n'
        "}\n\n"
        "Keep the suggestions practical, concise, and retail-friendly."
    )

    try:
        raw_response = await provider.generate(prompt, system_prompt=system_prompt)
        parsed = _extract_json_payload(raw_response)
        suggestion = ProductEnrichmentSuggestion.model_validate(parsed)
        await record_product_enrichment_run(
            run_id=run_id,
            tenant_id=tenant_id,
            user_id=user_id,
            request_payload=body.model_dump(mode="json"),
            suggestion=suggestion,
            status="completed",
        )
        return ProductEnrichmentResponse(run_id=run_id, suggestion=suggestion, status="completed")
    except Exception:  # noqa: BLE001
        logger.exception("Product enrichment failed for tenant %s", tenant_id)
        fallback = _fallback_suggestion(body)
        await record_product_enrichment_run(
            run_id=run_id,
            tenant_id=tenant_id,
            user_id=user_id,
            request_payload=body.model_dump(mode="json"),
            suggestion=fallback,
            status="failed",
        )
        return ProductEnrichmentResponse(
            run_id=run_id,
            suggestion=fallback,
            status="failed",
        )