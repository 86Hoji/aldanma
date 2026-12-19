"""Direct Claude access through the official Anthropic SDK (LLM_PROVIDER=anthropic)."""

import base64
from typing import Any

import anthropic

from app.engine.llm.base import Image, LLMError, health, log, parse_json


class AnthropicLLM:
    def __init__(self, model: str, api_key: str, timeout: float):
        self.name = f"anthropic:{model}"
        self.model = model
        self.client = anthropic.Anthropic(api_key=api_key or None, timeout=timeout, max_retries=1)
        health.configured = True

    def extract(self, system: str, text: str, images: list[Image], schema: dict[str, Any], schema_name: str) -> dict:
        content: list[dict] = [
            {"type": "image", "source": {"type": "base64", "media_type": img.media_type,
                                         "data": base64.standard_b64encode(img.data).decode()}}
            for img in images
        ]
        content.append({"type": "text", "text": text})
        try:
            response = self.client.messages.create(
                model=self.model,
                max_tokens=4000,
                system=system,
                messages=[{"role": "user", "content": content}],
                output_config={"format": {"type": "json_schema", "schema": schema}, "effort": "low"},
            )
        except anthropic.APIConnectionError as e:
            health.record(False)
            raise LLMError(f"{self.name}: connection error: {e}") from e
        except anthropic.APIStatusError as e:
            health.record(False)
            raise LLMError(f"{self.name}: HTTP {e.status_code}: {e.message}") from e
        if response.stop_reason == "refusal":
            health.record(True)
            raise LLMError(f"{self.name}: refused")
        raw = next((b.text for b in response.content if b.type == "text"), "")
        data = parse_json(raw)
        health.record(True)
        log.info("%s ok in=%s out=%s", self.name, response.usage.input_tokens, response.usage.output_tokens)
        return data
