"""OpenAI-compatible chat completions: OpenRouter (default), Gemini's OpenAI endpoint, local servers."""

import base64
from typing import Any

import httpx

from app.engine.llm.base import Image, LLMError, health, log, parse_json

OPENAI_COMPATIBLE = {
    "openrouter": "https://openrouter.ai/api/v1",
    "gemini": "https://generativelanguage.googleapis.com/v1beta/openai",
    "local": "http://localhost:11434/v1",
}


class OpenAICompatibleLLM:
    def __init__(self, provider: str, model: str, api_key: str, base_url: str, timeout: float):
        self.name = f"{provider}:{model}"
        self.provider, self.model, self.api_key = provider, model, api_key
        self.base_url, self.timeout = base_url.rstrip("/"), timeout
        health.configured = bool(api_key) or provider == "local"

    def extract(self, system: str, text: str, images: list[Image], schema: dict[str, Any], schema_name: str) -> dict:
        content: list[dict] = [
            {"type": "image_url", "image_url": {"url": f"data:{img.media_type};base64,{base64.b64encode(img.data).decode()}"}}
            for img in images
        ]
        content.append({"type": "text", "text": text})
        body = {
            "model": self.model,
            "max_tokens": 4000,
            "messages": [{"role": "system", "content": system}, {"role": "user", "content": content}],
            "response_format": {
                "type": "json_schema",
                "json_schema": {"name": schema_name, "strict": True, "schema": schema},
            },
        }
        headers = {"Authorization": f"Bearer {self.api_key}"} if self.api_key else {}
        if self.provider == "openrouter":
            headers |= {"X-Title": "Aldanma"}
        try:
            r = httpx.post(f"{self.base_url}/chat/completions", json=body, headers=headers, timeout=self.timeout)
        except httpx.HTTPError as e:
            health.record(False)
            raise LLMError(f"{self.name}: {e}") from e
        if r.status_code != 200:
            health.record(False)
            raise LLMError(f"{self.name}: HTTP {r.status_code} {r.text[:300]}")
        try:
            message = r.json()["choices"][0]["message"]
            data = parse_json(message.get("content") or "")
        except (KeyError, IndexError, ValueError, LLMError) as e:
            health.record(False)
            raise LLMError(f"{self.name}: bad response: {e}") from e
        health.record(True)
        usage = r.json().get("usage") or {}
        log.info("%s ok in=%s out=%s cost=%s", self.name, usage.get("prompt_tokens"), usage.get("completion_tokens"),
                 usage.get("cost"))
        return data
