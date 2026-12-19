import json
import logging
import time
from dataclasses import dataclass, field
from typing import Any, Protocol

log = logging.getLogger("aldanma.llm")


class LLMError(Exception):
    """The provider failed or returned something that is not the requested JSON."""


@dataclass
class Image:
    data: bytes
    media_type: str  # image/jpeg | image/png | image/webp


@dataclass
class Health:
    """Last outcome of a model call, for GET /meta (ok | degraded | down)."""

    last_ok: float | None = None
    last_error: float | None = None
    errors_in_row: int = 0
    configured: bool = True
    history: list[bool] = field(default_factory=list)

    def record(self, ok: bool) -> None:
        now = time.time()
        if ok:
            self.last_ok, self.errors_in_row = now, 0
        else:
            self.last_error, self.errors_in_row = now, self.errors_in_row + 1
        self.history = (self.history + [ok])[-20:]

    @property
    def status(self) -> str:
        if not self.configured:
            return "down"
        if self.errors_in_row >= 3:
            return "down"
        if self.history and not all(self.history[-5:]):
            return "degraded"
        return "ok"


health = Health()


class LLM(Protocol):
    name: str

    def extract(self, system: str, text: str, images: list[Image], schema: dict[str, Any], schema_name: str) -> dict:
        """Return a dict matching `schema` (JSON Schema, strict: all properties required)."""
        ...


def parse_json(raw: str) -> dict:
    """Models wrapped in a proxy sometimes add ```json fences; strip them before parsing."""
    raw = raw.strip()
    if raw.startswith("```"):
        raw = raw.strip("`")
        raw = raw[raw.find("{") :]
    try:
        data = json.loads(raw)
    except json.JSONDecodeError as e:
        raise LLMError(f"model did not return JSON: {e}") from e
    if not isinstance(data, dict):
        raise LLMError("model returned JSON that is not an object")
    return data
