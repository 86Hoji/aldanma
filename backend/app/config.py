from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BACKEND_DIR = Path(__file__).resolve().parent.parent
REPO_DIR = BACKEND_DIR.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BACKEND_DIR / ".env", extra="ignore")

    bot_token: str = ""
    bot_username: str = "aldanmaa_bot"
    internal_token: str = ""

    llm_provider: str = "openrouter"
    llm_model: str = "anthropic/claude-haiku-5.5"
    llm_api_key: str = ""
    llm_base_url: str = ""  # override for local / self-hosted OpenAI-compatible servers
    llm_timeout: float = 60.0
    reminders: bool = True  # hourly trip reminders inside the API process (needs BOT_TOKEN)

    database_url: str = f"sqlite:///{BACKEND_DIR / 'aldanma.db'}"
    web_origin: str = "http://localhost:5173"
    fixtures_dir: Path = REPO_DIR / "contracts" / "fixtures"
    init_data_max_age: int = 86400

    @property
    def cors_origins(self) -> list[str]:
        return [o.strip() for o in self.web_origin.split(",") if o.strip()]


@lru_cache
def get_settings() -> Settings:
    return Settings()
