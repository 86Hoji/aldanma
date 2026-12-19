"""Tiny persistent per-user state for the bot: chosen language. sqlite, survives restarts."""

import sqlite3
from functools import lru_cache

from aldanma_bot.config import get_settings


@lru_cache
def _conn() -> sqlite3.Connection:
    conn = sqlite3.connect(get_settings().state_db, check_same_thread=False)
    conn.execute("CREATE TABLE IF NOT EXISTS users (id INTEGER PRIMARY KEY, lang TEXT NOT NULL)")
    return conn


def get_lang(user_id: int, telegram_code: str | None = None) -> str:
    row = _conn().execute("SELECT lang FROM users WHERE id = ?", (user_id,)).fetchone()
    if row:
        return row[0]
    return "ru" if (telegram_code or "").startswith(("ru", "uk", "be", "kk")) else "uz"


def has_lang(user_id: int) -> bool:
    return _conn().execute("SELECT 1 FROM users WHERE id = ?", (user_id,)).fetchone() is not None


def set_lang(user_id: int, lang: str) -> None:
    conn = _conn()
    conn.execute("INSERT INTO users (id, lang) VALUES (?, ?) ON CONFLICT(id) DO UPDATE SET lang = excluded.lang",
                 (user_id, lang))
    conn.commit()
