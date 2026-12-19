""""I need help": optional location (only by the explicit button) → POST /help → contacts and steps."""

from aiogram import F, Router
from aiogram.filters import Command
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, Message

from aldanma_bot.api import ApiError
from aldanma_bot.format import render_help
from aldanma_bot.locales import all_texts, parse_country, t
from aldanma_bot.services import api
from aldanma_bot.ui import countries, help_location, lang_of, main_menu

router = Router(name="help")


class HelpForm(StatesGroup):
    location = State()
    country = State()


@router.message(F.text.in_(all_texts("menu_help")))
@router.message(Command("help_me"))
async def help_start(message: Message, state: FSMContext) -> None:
    lang = lang_of(message.from_user)
    await state.set_state(HelpForm.location)
    await message.answer(t("help_ask", lang), reply_markup=help_location(lang))


async def _send(message: Message, state: FSMContext, lang: str, user_id: int, country: str = "") -> None:
    data = await state.get_data()
    try:
        result = await api().help(user_id, lang, country_code=country, lat=data.get("lat"), lon=data.get("lon"))
    except ApiError as e:
        if e.status == 404 and not country:  # no current trip: ask where they are
            await state.set_state(HelpForm.country)
            await message.answer(t("help_country", lang), reply_markup=countries(lang, "helpc"))
            return
        await state.clear()
        await message.answer(e.message or t("backend_down", lang), reply_markup=main_menu(lang))
        return
    await state.clear()
    await message.answer(render_help(result, lang), reply_markup=main_menu(lang))


@router.message(HelpForm.location, F.location)
async def help_with_location(message: Message, state: FSMContext) -> None:
    await state.update_data(lat=message.location.latitude, lon=message.location.longitude)
    await _send(message, state, lang_of(message.from_user), message.from_user.id)


@router.message(HelpForm.location, F.text.in_(all_texts("btn_no_location")))
async def help_without_location(message: Message, state: FSMContext) -> None:
    await _send(message, state, lang_of(message.from_user), message.from_user.id)


@router.callback_query(HelpForm.country, F.data.startswith("helpc:"))
async def help_country_button(call: CallbackQuery, state: FSMContext) -> None:
    await call.answer()
    await _send(call.message, state, lang_of(call.from_user), call.from_user.id, call.data.split(":", 1)[1])


@router.message(HelpForm.country, F.text)
async def help_country_text(message: Message, state: FSMContext) -> None:
    lang = lang_of(message.from_user)
    code = parse_country(message.text)
    if not code:
        await message.answer(t("trip_country_bad", lang), reply_markup=countries(lang, "helpc"))
        return
    await _send(message, state, lang, message.from_user.id, code)
