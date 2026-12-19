"""Trip: "I'm going" → country, visa end, contract end → POST /trips → country card and rules."""

import re
from datetime import date

from aiogram import F, Router
from aiogram.fsm.context import FSMContext
from aiogram.fsm.state import State, StatesGroup
from aiogram.types import CallbackQuery, InlineKeyboardButton, InlineKeyboardMarkup, Message

from aldanma_bot.api import ApiError
from aldanma_bot.format import render_country
from aldanma_bot.locales import all_texts, country_label, parse_country, t
from aldanma_bot.services import api
from aldanma_bot.ui import cancel_only, countries, lang_of, main_menu

router = Router(name="trip")
DATE_RE = re.compile(r"^\s*(\d{1,2})[./-](\d{1,2})[./-](\d{4})\s*$")


class TripForm(StatesGroup):
    country = State()
    visa = State()
    contract = State()


def parse_date(text: str) -> date | None:
    m = DATE_RE.match(text or "")
    if not m:
        return None
    d, mth, y = (int(x) for x in m.groups())
    try:
        return date(y, mth, d)
    except ValueError:
        return None


@router.message(F.text.in_(all_texts("menu_trip")))
async def trip_menu(message: Message, state: FSMContext) -> None:
    await state.clear()
    lang = lang_of(message.from_user)
    try:
        trips = await api().trips(message.from_user.id, lang)
    except ApiError as e:
        await message.answer(e.message or t("backend_down", lang))
        return
    lines = [t("trip_line", lang, country=country_label(x["country_code"], lang),
               visa=date.fromisoformat(x["visa_expires_on"]).strftime("%d.%m.%Y"),
               contract=date.fromisoformat(x["contract_ends_on"]).strftime("%d.%m.%Y"))
             for x in trips if x["status"] != "returned"]
    kb = InlineKeyboardMarkup(inline_keyboard=[[InlineKeyboardButton(text=t("btn_add_trip", lang), callback_data="trip:")]])
    await message.answer("\n".join(lines) or t("trips_none", lang), reply_markup=kb)


@router.callback_query(F.data.startswith("trip:"))
async def trip_start(call: CallbackQuery, state: FSMContext) -> None:
    lang = lang_of(call.from_user)
    check_id = call.data.split(":", 1)[1] or None
    data = {"check_id": check_id, "segment": "labor_agency"}
    if check_id:  # prefill from the check
        try:
            check = await api().get_check(check_id, lang)
            if check["segment"] != "unknown":
                data["segment"] = check["segment"]
            if check.get("country"):
                data["suggest"] = check["country"]["code"]
        except ApiError:
            pass
    await state.set_data(data)
    await state.set_state(TripForm.country)
    await call.answer()
    await call.message.answer(t("trip_country", lang), reply_markup=countries(lang, "tripc"))


async def _country_chosen(target: Message, state: FSMContext, code: str, lang: str) -> None:
    await state.update_data(country_code=code)
    await state.set_state(TripForm.visa)
    await target.answer(f"🌍 {country_label(code, lang)}\n\n{t('trip_visa', lang)}", reply_markup=cancel_only(lang))


@router.callback_query(TripForm.country, F.data.startswith("tripc:"))
async def trip_country_button(call: CallbackQuery, state: FSMContext) -> None:
    await call.answer()
    await _country_chosen(call.message, state, call.data.split(":", 1)[1], lang_of(call.from_user))


@router.message(TripForm.country, F.text)
async def trip_country_text(message: Message, state: FSMContext) -> None:
    lang = lang_of(message.from_user)
    code = parse_country(message.text)
    if not code:
        await message.answer(t("trip_country_bad", lang), reply_markup=countries(lang, "tripc"))
        return
    await _country_chosen(message, state, code, lang)


@router.message(TripForm.visa, F.text)
async def trip_visa(message: Message, state: FSMContext) -> None:
    lang = lang_of(message.from_user)
    when = parse_date(message.text)
    if not when:
        await message.answer(t("trip_date_bad", lang), reply_markup=cancel_only(lang))
        return
    await state.update_data(visa_expires_on=when.isoformat())
    await state.set_state(TripForm.contract)
    await message.answer(t("trip_contract", lang), reply_markup=cancel_only(lang))


@router.message(TripForm.contract, F.text)
async def trip_contract(message: Message, state: FSMContext) -> None:
    lang = lang_of(message.from_user)
    when = parse_date(message.text)
    if not when:
        await message.answer(t("trip_date_bad", lang), reply_markup=cancel_only(lang))
        return
    data = await state.get_data()
    await state.clear()
    try:
        await api().create_trip(message.from_user.id, lang, country_code=data["country_code"],
                                segment=data["segment"], check_id=data.get("check_id"),
                                visa_expires_on=data["visa_expires_on"], contract_ends_on=when.isoformat())
    except ApiError as e:
        await message.answer(e.message or t("backend_down", lang), reply_markup=main_menu(lang))
        return
    await message.answer(t("trip_saved", lang, country=country_label(data["country_code"], lang)),
                         reply_markup=main_menu(lang))
    await send_country(message, data["country_code"], lang)


async def send_country(message: Message, code: str, lang: str) -> None:
    try:
        card = await api().country(code, lang)
    except ApiError as e:
        await message.answer(t("no_mission", lang) if e.status == 404 else (e.message or t("backend_down", lang)))
        return
    await message.answer(render_country(card, lang))
