"""Shared bot-side actions: the backend client and sending a rendered check."""

from functools import lru_cache

from aiogram.types import Message

from aldanma_bot.api import Api, ApiError
from aldanma_bot.format import render_check
from aldanma_bot.locales import t
from aldanma_bot.ui import check_actions


@lru_cache
def api() -> Api:
    return Api()


async def reply_check(message: Message, result: dict, lang: str) -> None:
    parts = render_check(result, lang)
    for i, text in enumerate(parts):
        last = i == len(parts) - 1
        await message.answer(text, reply_markup=check_actions(result["id"], lang) if last else None)


async def send_check(message: Message, check_id: str, lang: str) -> None:
    try:
        result = await api().get_check(check_id, lang)
    except ApiError as e:
        await message.answer(t("check_missing", lang) if e.status == 404 else (e.message or t("backend_down", lang)))
        return
    await reply_check(message, result, lang)
