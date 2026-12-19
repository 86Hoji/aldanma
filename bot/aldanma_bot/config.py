from functools import lru_cache
from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict

BOT_DIR = Path(__file__).resolve().parent.parent


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=BOT_DIR / ".env", extra="ignore")

    bot_token: str = ""
    api_url: str = "http://localhost:8000/api/v1"
    internal_token: str = ""
    miniapp_url: str = ""
    state_db: str = str(BOT_DIR / "bot.db")
    check_timeout: float = 120.0


@lru_cache
def get_settings() -> Settings:
    return Settings()
