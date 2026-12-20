"""Shared dependencies: language and auth for personal endpoints."""

import hmac
from dataclasses import dataclass
from typing import Annotated, Literal
from urllib.parse import unquote

from fastapi import Depends, Header, Query

from app.config import Settings, get_settings
from app.errors import ApiError
from app.models.common import Lang
from app.telegram_auth import InvalidInitData, validate_init_data

LangQuery = Annotated[Lang, Query(description="Response language: uz (Latin, default) or ru")]


@dataclass
class Caller:
    kind: Literal["telegram", "internal"]
    telegram_user_id: int | None
    first_name: str | None = None

    def user_id(self, from_request: int | None, lang: Lang = "uz") -> int:
        """Mini App: the id from initData. Bot: the id it sent in the body / query."""
        if self.kind == "telegram":
            assert self.telegram_user_id is not None
            return self.telegram_user_id
        if from_request is None:
            raise ApiError("bad_request", "telegram_user_id is required with X-Internal-Token", lang)  # bot-only, not user-facing
        return from_request


def get_caller(
    settings: Annotated[Settings, Depends(get_settings)],
    x_telegram_init_data: Annotated[str | None, Header()] = None,
    x_internal_token: Annotated[str | None, Header()] = None,
    x_telegram_first_name: Annotated[str | None, Header()] = None,
    lang: LangQuery = "uz",
) -> Caller:
    if x_internal_token is not None:
        if settings.internal_token and hmac.compare_digest(x_internal_token, settings.internal_token):
            # the bot passes the user's Telegram first name (percent-encoded) for family messages
            name = unquote(x_telegram_first_name or "").strip()[:64] or None
            return Caller(kind="internal", telegram_user_id=None, first_name=name)
        raise ApiError("unauthorized", lang=lang)
    if x_telegram_init_data:
        try:
            user = validate_init_data(x_telegram_init_data, settings.bot_token, settings.init_data_max_age)
        except InvalidInitData:
            raise ApiError("unauthorized", lang=lang) from None
        return Caller(kind="telegram", telegram_user_id=user.id, first_name=user.first_name)
    raise ApiError("unauthorized", lang=lang)


CallerDep = Annotated[Caller, Depends(get_caller)]


def current_user_id(caller: Caller, from_request: int | None, db, lang: Lang = "uz") -> int:
    """Resolve the user and keep their name / language fresh (the language of later notifications)."""
    from app.services.personal import touch_user

    user_id = caller.user_id(from_request, lang)
    touch_user(db, user_id, caller.first_name, lang)
    db.commit()
    return user_id
