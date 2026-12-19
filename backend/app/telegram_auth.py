"""Telegram Mini App initData validation (https://core.telegram.org/bots/webapps#validating-data-received-via-the-mini-app)."""

import hashlib
import hmac
import json
import time
from dataclasses import dataclass
from urllib.parse import parse_qsl


@dataclass
class TelegramUser:
    id: int
    first_name: str | None


class InvalidInitData(Exception):
    pass


def validate_init_data(init_data: str, bot_token: str, max_age: int = 86400, now: float | None = None) -> TelegramUser:
    if not bot_token:
        raise InvalidInitData("bot token is not configured")
    pairs = dict(parse_qsl(init_data, keep_blank_values=True, strict_parsing=False))
    received_hash = pairs.pop("hash", None)
    if not received_hash:
        raise InvalidInitData("hash is missing")

    check_string = "\n".join(f"{k}={v}" for k, v in sorted(pairs.items()))
    secret = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    expected = hmac.new(secret, check_string.encode(), hashlib.sha256).hexdigest()
    if not hmac.compare_digest(expected, received_hash):
        raise InvalidInitData("bad hash")

    try:
        auth_date = int(pairs.get("auth_date", "0"))
    except ValueError as e:
        raise InvalidInitData("bad auth_date") from e
    if max_age and (now or time.time()) - auth_date > max_age:
        raise InvalidInitData("initData expired")

    try:
        user = json.loads(pairs["user"])
        return TelegramUser(id=int(user["id"]), first_name=user.get("first_name"))
    except (KeyError, ValueError, TypeError) as e:
        raise InvalidInitData("user is missing") from e


def sign_init_data(fields: dict[str, str], bot_token: str) -> str:
    """Builds a valid initData string. For tests and local development only."""
    from urllib.parse import urlencode

    check_string = "\n".join(f"{k}={v}" for k, v in sorted(fields.items()))
    secret = hmac.new(b"WebAppData", bot_token.encode(), hashlib.sha256).digest()
    digest = hmac.new(secret, check_string.encode(), hashlib.sha256).hexdigest()
    return urlencode({**fields, "hash": digest})
