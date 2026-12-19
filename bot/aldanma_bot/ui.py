"""Keyboards and small helpers shared by the handlers."""

from aiogram.types import (
    InlineKeyboardButton,
    InlineKeyboardMarkup,
    KeyboardButton,
    ReplyKeyboardMarkup,
    User,
    WebAppInfo,
)

from aldanma_bot import state
from aldanma_bot.config import get_settings
from aldanma_bot.locales import POPULAR, country_label, t


def lang_of(user: User | None) -> str:
    if user is None:
        return "uz"
    return state.get_lang(user.id, user.language_code)


def main_menu(lang: str) -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text=t("menu_check", lang))],
            [KeyboardButton(text=t("menu_trip", lang)), KeyboardButton(text=t("menu_family", lang))],
            [KeyboardButton(text=t("menu_help", lang)), KeyboardButton(text=t("menu_lang", lang))],
        ],
        resize_keyboard=True,
        is_persistent=True,
    )


def lang_choice() -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[
        InlineKeyboardButton(text="🇺🇿 O'zbekcha", callback_data="lang:uz"),
        InlineKeyboardButton(text="🇷🇺 Русский", callback_data="lang:ru"),
    ]])


def check_actions(check_id: str, lang: str) -> InlineKeyboardMarkup:
    rows = [
        [InlineKeyboardButton(text=t("btn_share", lang), callback_data=f"share:{check_id}")],
        [InlineKeyboardButton(text=t("btn_payee", lang), callback_data="payee")],
        [InlineKeyboardButton(text=t("btn_trip", lang), callback_data=f"trip:{check_id}")],
    ]
    miniapp = get_settings().miniapp_url
    if miniapp.startswith("https://"):
        sep = "&" if "?" in miniapp else "?"
        rows.insert(1, [InlineKeyboardButton(text=t("btn_miniapp", lang),
                                             web_app=WebAppInfo(url=f"{miniapp}{sep}check_id={check_id}"))])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def countries(lang: str, prefix: str) -> InlineKeyboardMarkup:
    buttons = [InlineKeyboardButton(text=country_label(c, lang), callback_data=f"{prefix}:{c}") for c in POPULAR]
    rows = [buttons[i:i + 2] for i in range(0, len(buttons), 2)]
    rows.append([InlineKeyboardButton(text=t("cancel", lang), callback_data="cancel")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


def cancel_only(lang: str) -> InlineKeyboardMarkup:
    return InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text=t("cancel", lang), callback_data="cancel")]])


def help_location(lang: str) -> ReplyKeyboardMarkup:
    return ReplyKeyboardMarkup(
        keyboard=[
            [KeyboardButton(text=t("btn_location", lang), request_location=True)],
            [KeyboardButton(text=t("btn_no_location", lang))],
            [KeyboardButton(text=t("cancel", lang))],
        ],
        resize_keyboard=True,
        one_time_keyboard=True,
    )
