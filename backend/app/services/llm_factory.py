"""Factory for selecting the configured LLM provider."""

from app.core.config import settings
from app.providers.llm.base import LLMProvider
from app.providers.llm.ollama_provider import OllamaProvider


def get_llm_provider() -> LLMProvider:
    """Return the configured LLM provider implementation."""
    provider_name = settings.LLM_PROVIDER.lower().strip()

    if provider_name == "ollama":
        return OllamaProvider()

    raise ValueError(f"Unsupported LLM provider: {settings.LLM_PROVIDER}")