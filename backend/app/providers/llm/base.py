"""Base interface for pluggable LLM providers."""

from abc import ABC, abstractmethod


class LLMProvider(ABC):
    """Abstract interface implemented by local or hosted LLM providers."""

    @abstractmethod
    async def generate(self, prompt: str, *, system_prompt: str | None = None) -> str:
        """Return a text completion for the given prompt."""
