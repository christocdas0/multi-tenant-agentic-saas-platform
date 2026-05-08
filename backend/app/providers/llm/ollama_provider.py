"""Ollama-backed local LLM provider."""

import httpx

from app.core.config import settings
from app.providers.llm.base import LLMProvider


class OllamaProvider(LLMProvider):
    """Invoke a local Ollama model through its HTTP API."""

    def __init__(self, base_url: str | None = None, model: str | None = None) -> None:
        self.base_url = (base_url or settings.OLLAMA_BASE_URL).rstrip("/")
        self.model = model or settings.OLLAMA_MODEL

    async def generate(self, prompt: str, *, system_prompt: str | None = None) -> str:
        payload = {
            "model": self.model,
            "stream": False,
            "messages": [],
        }

        if system_prompt:
            payload["messages"].append({"role": "system", "content": system_prompt})

        payload["messages"].append({"role": "user", "content": prompt})

        async with httpx.AsyncClient(timeout=60.0) as client:
            response = await client.post(f"{self.base_url}/api/chat", json=payload)
            response.raise_for_status()

        data = response.json()
        message = data.get("message", {})
        content = message.get("content")

        if not content:
            raise ValueError("Ollama response did not contain message content")

        return content.strip()
