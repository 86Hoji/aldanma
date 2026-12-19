"""/start (with fam_ / chk_ deep links), language choice, cancel."""

from aiogram import F, Router
from aiogram.filters import Command, CommandObject, CommandStart
from aiogram.fsm.context import FSMContext
from aiogram.types import CallbackQuery, Message

from aldanma_bot import state as prefs
from aldanma_bot.api import ApiError
from aldanma_bot.locales import all_texts, t
from aldanma_bot.services import api, send_check
from aldanma_bot.ui import lang_choice, lang_of, main_menu

router = Router(name="start")


@router.message(CommandStart(deep_link=True))
async def start_deep_link(message: Message, command: CommandObject) -> None:
    lang = lang_of(message.from_user)
    arg = command.args or ""
    if arg.startswith("fam_"):
        try:
            owner = await api().accept_invite(message.from_user.id, arg, message.from_user.first_name, lang)
        except ApiError as e:
            await message.answer(e.message or t("backend_down", lang), reply_markup=main_menu(lang))
            return
        await message.answer(t("linked", lang, name=owner.get("owner_first_name") or "—"), reply_markup=main_menu(lang))
        return
    if arg.startswith("chk_"):
        await send_check(message, arg, lang)
        return
    await start(message)


@router.message(CommandStart())
async def start(message: Message) -> None:
    if not prefs.has_lang(message.from_user.id):
        await message.answer(t("choose_lang", "uz"), reply_markup=lang_choice())
        return
    lang = lang_of(message.from_user)
    await message.answer(t("start", lang), reply_markup=main_menu(lang))


@router.callback_query(F.data.startswith("lang:"))
async def set_language(call: CallbackQuery) -> None:
    lang = call.data.split(":", 1)[1]
    prefs.set_lang(call.from_user.id, "ru" if lang == "ru" else "uz")
    await call.answer(t("lang_set", lang))
    await call.message.edit_text(t("lang_set", lang))
    await call.message.answer(t("start", lang), reply_markup=main_menu(lang))


@router.message(Command("lang"))
@router.message(F.text.in_(all_texts("menu_lang")))
async def choose_language(message: Message) -> None:
    await message.answer(t("choose_lang", "uz"), reply_markup=lang_choice())


@router.message(Command("cancel"))
@router.message(F.text.in_(all_texts("cancel")))
async def cancel(message: Message, state: FSMContext) -> None:
    await state.clear()
    lang = lang_of(message.from_user)
    await message.answer(t("cancelled", lang), reply_markup=main_menu(lang))


@router.callback_query(F.data == "cancel")
async def cancel_inline(call: CallbackQuery, state: FSMContext) -> None:
    await state.clear()
    lang = lang_of(call.from_user)
    await call.answer()
    await call.message.edit_text(t("cancelled", lang))
