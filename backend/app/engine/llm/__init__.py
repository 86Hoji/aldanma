"""One door to every language model. Engine code calls `get_llm().extract(...)` and never imports a
provider SDK directly. Pick the provider and model in .env (LLM_PROVIDER, LLM_MODEL).

The model only *reads* (text + images → JSON). It never decides the verdict: rules do.
"""

from functools import lru_cache

from app.config import get_settings
from app.engine.llm.base import LLM, LLMError, health
from app.engine.llm.openai_compat import OPENAI_COMPATIBLE, OpenAICompatibleLLM

__all__ = ["LLM", "LLMError", "get_llm", "health"]


@lru_cache
def get_llm() -> LLM:
    s = get_settings()
    provider = s.llm_provider.lower()
    if provider == "anthropic":
        from app.engine.llm.anthropic_llm import AnthropicLLM

        return AnthropicLLM(model=s.llm_model, api_key=s.llm_api_key, timeout=s.llm_timeout)
    if provider in OPENAI_COMPATIBLE:
        return OpenAICompatibleLLM(
            provider=provider,
            model=s.llm_model,
            api_key=s.llm_api_key,
            base_url=s.llm_base_url or OPENAI_COMPATIBLE[provider],
            timeout=s.llm_timeout,
        )
    raise ValueError(f"unknown LLM_PROVIDER {s.llm_provider!r}: use openrouter, anthropic, gemini or local")
