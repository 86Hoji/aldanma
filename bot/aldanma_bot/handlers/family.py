"""Family shield: list, invite link, unlink."""

from html import escape
from urllib.parse import quote

from aiogram import F, Router
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from aldanma_bot.api import ApiError
from aldanma_bot.locales import all_texts, t
from aldanma_bot.services import api
from aldanma_bot.ui import lang_of

router = Router(name="family")


def family_keyboard(members: list[dict], lang: str) -> InlineKeyboardMarkup:
    rows = [[InlineKeyboardButton(text=t("btn_invite", lang), callback_data="fam:invite")]]
    for m in members:
        rows.append([InlineKeyboardButton(text=t("btn_unlink", lang, name=m["first_name"]),
                                          callback_data=f"fam:unlink:{m['id']}")])
    return InlineKeyboardMarkup(inline_keyboard=rows)


async def _show(target: Message, user_id: int, lang: str, edit: bool = False) -> None:
    try:
        members = await api().family(user_id, lang)
    except ApiError as e:
        await target.answer(e.message or t("backend_down", lang))
        return
    if members:
        text = t("family_list", lang, names="\n".join(f"• {escape(m['first_name'])}" for m in members))
    else:
        text = t("family_none", lang)
    if edit:
        await target.edit_text(text, reply_markup=family_keyboard(members, lang))
    else:
        await target.answer(text, reply_markup=family_keyboard(members, lang))


@router.message(F.text.in_(all_texts("menu_family")))
async def family_menu(message: Message, state: FSMContext) -> None:
    await state.clear()
    await _show(message, message.from_user.id, lang_of(message.from_user))


@router.callback_query(F.data == "fam:invite")
async def invite(call: CallbackQuery) -> None:
    lang = lang_of(call.from_user)
    try:
        inv = await api().invite(call.from_user.id, lang)
    except ApiError as e:
        await call.answer(e.message or t("backend_down", lang), show_alert=True)
        return
    await call.answer()
    link = inv["deep_link"]
    share_url = f"https://t.me/share/url?url={quote(link)}&text={quote(t('invite_share_text', lang))}"
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text=t("btn_forward_invite", lang), url=share_url)]])
    await call.message.answer(t("invite", lang, link=link), reply_markup=kb)


@router.callback_query(F.data.startswith("fam:unlink:"))
async def unlink(call: CallbackQuery) -> None:
    lang = lang_of(call.from_user)
    member_id = call.data.split(":", 2)[2]
    try:
        await api().unlink(call.from_user.id, member_id, lang)
    except ApiError as e:
        await call.answer(e.message or t("backend_down", lang), show_alert=True)
        return
    await call.answer(t("unlinked", lang))
    await _show(call.message, call.from_user.id, lang, edit=True)
