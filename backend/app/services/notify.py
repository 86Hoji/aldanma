"""Sending messages to users through the bot (Telegram Bot API, called directly with httpx).

The API process sends notifications itself, so `POST /help` can say how many relatives were actually
reached. Without BOT_TOKEN nothing is sent and every attempt is logged as `skipped`.
"""

import logging
from collections.abc import Callable
from datetime import UTC, datetime

import httpx
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import Notification

log = logging.getLogger("aldanma.notify")

Sender = Callable[[str, dict], dict]


def telegram_call(method: str, payload: dict) -> dict:
    token = get_settings().bot_token
    if not token:
        raise RuntimeError("BOT_TOKEN is not set")
    r = httpx.post(f"https://api.telegram.org/bot{token}/{method}", json=payload, timeout=10)
    data = r.json()
    if not data.get("ok"):
        raise RuntimeError(data.get("description") or f"HTTP {r.status_code}")
    return data["result"]


# swapped in tests
sender: Sender = telegram_call


def send(db: Session, chat_id: int, text: str, kind: str, ref: str | None = None, *,
         buttons: list[tuple[str, str]] | None = None, location: tuple[float, float] | None = None,
         dedup_key: str | None = None) -> bool:
    """Send one message (plus an optional location). Returns True when Telegram accepted it."""
    if dedup_key and db.query(Notification).filter(Notification.dedup_key == dedup_key).first():
        return False
    status, error = "sent", None
    if not get_settings().bot_token:
        status, error = "skipped", "no BOT_TOKEN"
    else:
        payload: dict = {"chat_id": chat_id, "text": text, "disable_web_page_preview": True}
        if buttons:
            payload["reply_markup"] = {"inline_keyboard": [[{"text": t, "url": u}] for t, u in buttons]}
        try:
            sender("sendMessage", payload)
            if location:
                sender("sendLocation", {"chat_id": chat_id, "latitude": location[0], "longitude": location[1]})
        except Exception as e:  # blocked bot, chat not found, network
            status, error = "failed", str(e)[:200]
            log.warning("notify %s to %s failed: %s", kind, chat_id, error)
    db.add(Notification(chat_id=chat_id, kind=kind, ref=ref, dedup_key=dedup_key, status=status, error=error,
                        created_at=datetime.now(UTC)))
    try:
        db.commit()
    except IntegrityError:  # the same reminder raced in from another worker
        db.rollback()
        return False
    return status == "sent"
