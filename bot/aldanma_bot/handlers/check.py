"""The check flow: anything that looks like an ad → POST /check → four-part answer with buttons.
Also: "send to family" and "check a card / phone"."""

import re
from collections import OrderedDict

from aiogram import Bot, F, Router
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, Message

from aldanma_bot.api import ApiError
from aldanma_bot.locales import all_texts, t
from aldanma_bot.services import api, reply_check
from aldanma_bot.ui import cancel_only, lang_of, main_menu

router = Router(name="check")

MAX_BYTES = 10 * 1024 * 1024
DOC_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
TG_LINK = re.compile(r"^\s*(https?://(?:www\.)?t(?:elegram)?\.me/\S+)\s*$")
CARD_RE = re.compile(r"^\D*(\d[\d\s-]{11,22}\d)\D*$")

_busy: set[int] = set()
_albums: OrderedDict[str, None] = OrderedDict()  # media_group_id already checked (one check per album)


class PayeeForm(StatesGroup):
    value = State()


@router.message(F.text.in_(all_texts("menu_check")))
async def ask_for_ad(message: Message, state: FSMContext) -> None:
    await state.clear()
    await message.answer(t("send_ad", lang_of(message.from_user)))


# ---------- send to family ----------

@router.callback_query(F.data.startswith("share:"))
async def share(call: CallbackQuery) -> None:
    lang = lang_of(call.from_user)
    check_id = call.data.split(":", 1)[1]
    try:
        sent = await api().share(call.from_user.id, check_id, lang)
    except ApiError as e:
        await call.answer(e.message or t("backend_down", lang), show_alert=True)
        return
    await call.answer(t("shared", lang, n=sent) if sent else t("shared_none", lang), show_alert=True)


# ---------- card / phone ----------

@router.callback_query(F.data == "payee")
async def payee_start(call: CallbackQuery, state: FSMContext) -> None:
    lang = lang_of(call.from_user)
    await state.set_state(PayeeForm.value)
    await call.answer()
    await call.message.answer(t("payee_ask", lang), reply_markup=cancel_only(lang))


def classify_payee(text: str) -> tuple[str, str] | None:
    digits = re.sub(r"\D", "", text)
    if 15 <= len(digits) <= 19:
        return "card", digits
    if 9 <= len(digits) <= 13:
        return "phone", digits
    return None


@router.message(PayeeForm.value, F.text)
async def payee_value(message: Message, state: FSMContext) -> None:
    lang = lang_of(message.from_user)
    found = classify_payee(message.text)
    if not found:
        await message.answer(t("payee_bad", lang), reply_markup=cancel_only(lang))
        return
    await state.clear()
    kind, value = found
    try:
        r = await api().payee(value, kind, lang)
    except ApiError as e:
        await message.answer(e.message or t("backend_down", lang))
        return
    icon = "🟠" if r["seen_count"] else "⚪"
    await message.answer(f"{icon} <code>{r['masked']}</code>\n{r['text']}", reply_markup=main_menu(lang))


# ---------- the ad itself (catch-all, registered last) ----------

async def _run(message: Message, lang: str, **payload) -> None:
    user_id = message.from_user.id
    if user_id in _busy:
        await message.answer(t("busy", lang))
        return
    _busy.add(user_id)
    waiting = await message.answer(t("checking", lang))
    try:
        result = await api().check(lang, **payload)
    except ApiError as e:
        await waiting.edit_text(e.message or t("backend_down", lang))
        return
    finally:
        _busy.discard(user_id)
    await waiting.delete()
    await reply_check(message, result, lang)


def _first_of_album(message: Message) -> bool:
    if not message.media_group_id:
        return True
    if message.media_group_id in _albums:
        return False
    _albums[message.media_group_id] = None
    while len(_albums) > 500:
        _albums.popitem(last=False)
    return True


@router.message(F.photo)
async def photo(message: Message, bot: Bot) -> None:
    if not _first_of_album(message):
        return
    lang = lang_of(message.from_user)
    biggest = message.photo[-1]
    if biggest.file_size and biggest.file_size > MAX_BYTES:
        await message.answer(t("too_big", lang))
        return
    data = await bot.download(biggest.file_id)
    await _run(message, lang, text=message.caption, file=("ad.jpg", data.read(), "image/jpeg"))


@router.message(F.document)
async def document(message: Message, bot: Bot) -> None:
    lang = lang_of(message.from_user)
    doc = message.document
    if doc.mime_type not in DOC_TYPES:
        await message.answer(t("bad_file", lang))
        return
    if doc.file_size and doc.file_size > MAX_BYTES:
        await message.answer(t("too_big", lang))
        return
    data = await bot.download(doc.file_id)
    await _run(message, lang, text=message.caption, file=(doc.file_name or "ad", data.read(), doc.mime_type))


@router.message(F.text & ~F.text.startswith("/"))
async def text(message: Message) -> None:
    lang = lang_of(message.from_user)
    link = TG_LINK.match(message.text)
    if link:
        await _run(message, lang, url=link.group(1))
    else:
        await _run(message, lang, text=message.text)
