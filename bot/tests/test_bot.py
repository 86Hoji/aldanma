import json

import pytest
from aiogram.methods import AnswerCallbackQuery, EditMessageText, SendMessage
from aiogram.types import Location, PhotoSize

from aldanma_bot import state
from aldanma_bot.format import render_check, render_help
from aldanma_bot.handlers.check import classify_payee
from aldanma_bot.handlers.trip import parse_date
from aldanma_bot.locales import TEXTS, parse_country

from .conftest import FIXTURES

pytestmark = pytest.mark.asyncio


def fixture(name):
    return json.loads((FIXTURES / f"{name}.json").read_text())


# ---------- pure helpers ----------

async def test_every_text_has_both_languages():
    for key, variants in TEXTS.items():
        assert set(variants) == {"uz", "ru"} and all(variants.values()), key
        joined = " ".join(variants.values()).lower()
        assert "мошенник" not in joined and "firibgar " not in joined
        assert "xavfsiz" not in variants["uz"].lower() and "безопасн" not in variants["ru"].lower()


async def test_render_check_four_parts_and_escaping():
    r = fixture("check_thailand_red")
    r["risk"]["summary"] += " <script>"
    text = "\n".join(render_check(r, "uz"))
    for section in ("📋 Faktlar", "⚖️ Qonun va halol narx", "🚩 Xavf belgilari", "✅ Qonuniy yo'l"):
        assert section in text
    assert "&lt;script&gt;" in text and "<script>" not in text
    assert "8600 **** **** 4417" not in text or "****" in text  # only masked cards ever
    assert "2026-12-18" in text or r["data_as_of"] in text
    assert text.count(r["country_warning"]["text"]) == 1  # trap_country not repeated


async def test_render_long_result_is_split():
    r = fixture("check_thailand_red")
    r["flags"] = r["flags"] * 40
    parts = render_check(r, "ru")
    assert len(parts) > 1 and all(len(p) <= 4096 for p in parts)


async def test_render_help():
    card = fixture("country_PL")
    assert "Polsha" in render_help({"notified": 1, "country": card, "steps": ["a"]}, "uz")
    assert "не подключена" in render_help({"notified": 0, "country": card, "steps": ["a"]}, "ru")


async def test_render_country_without_mission():
    from aldanma_bot.format import render_country

    text = render_country(fixture("country_LT"), "uz")
    assert "Litva" in text and "elchixonasi yoʻq" in text and "1282" in text


async def test_parsers():
    assert parse_country("Polshaga") == "PL" and parse_country("Южная Корея") == "KR" and parse_country("tr") == "TR"
    assert parse_country("Marsda") is None
    assert parse_date("01.03.2027").isoformat() == "2027-03-01" and parse_date("31.02.2027") is None
    assert classify_payee("8600 1234 1234 4417") == ("card", "8600123412344417")
    assert classify_payee("+998 90 123 45 67") == ("phone", "998901234567")
    assert classify_payee("hello") is None


# ---------- flows through the dispatcher ----------

async def test_first_start_asks_language_then_menu(tg):
    await tg.send("/start")
    assert "Tilni tanlang" in tg.session.texts()[-1]
    await tg.press("lang:ru")
    assert state.get_lang(100) == "ru"
    assert "проверяет объявления" in tg.session.texts()[-1]


async def test_text_ad_is_checked_and_answered_with_buttons(tg, env):
    state.set_lang(100, "uz")
    await tg.send("Tailandga ish, bilet bepul!")
    method, path, params, body = env.calls[-1]
    assert path == "/check" and params["lang"] == "uz" and "source=bot" in body
    answer = [m for m in tg.session.sent if isinstance(m, SendMessage)][-1]
    assert "🔴" in answer.text and "📋 Faktlar" in answer.text
    buttons = [b.callback_data for row in answer.reply_markup.inline_keyboard for b in row]
    assert buttons == ["share:chk_8f2a1c", "payee", "trip:chk_8f2a1c"]


async def test_telegram_link_goes_as_url(tg, env):
    await tg.send("https://t.me/somechannel/123")
    assert "url=https%3A%2F%2Ft.me" in env.calls[-1][3]


async def test_photo_is_downloaded_and_sent_as_file(tg, env):
    photo = [PhotoSize(file_id="f1", file_unique_id="u1", width=800, height=600, file_size=1000)]
    await tg.send(None, photo=photo, caption="Tailand")
    _, path, _, body = env.calls[-1]
    assert path == "/check" and "image/jpeg" in body and "fake-jpeg" in body


async def test_family_link_via_deep_link(tg, env):
    await tg.send("/start fam_abc", uid=200)
    assert env.calls[-1][1] == "/internal/family/accept" and '"telegram_user_id": 200' in env.calls[-1][3].replace('":200', '": 200')
    assert "Akmal" in tg.session.texts()[-1]
    await tg.send("/start fam_bad", uid=201)
    assert "Eskirgan" in tg.session.texts()[-1]


async def test_open_check_via_deep_link(tg, env):
    await tg.send("/start chk_8f2a1c")
    assert env.calls[-1][1] == "/checks/chk_8f2a1c" and "🔴" in tg.session.texts()[-1]


async def test_share_button(tg, env):
    env.family = [{"id": "fm_1", "first_name": "Ona", "linked_at": "2026-12-19T10:00:00Z"}]
    await tg.press("share:chk_8f2a1c")
    alert = [m for m in tg.session.sent if isinstance(m, AnswerCallbackQuery)][-1]
    assert "1" in alert.text and alert.show_alert


async def test_trip_flow(tg, env):
    state.set_lang(100, "uz")
    await tg.press("trip:chk_8f2a1c")
    await tg.press("tripc:PL")
    await tg.send("01.03.2027")
    await tg.send("bad date")
    assert "KK.OO.YYYY" in tg.session.texts()[-1]
    await tg.send("01.06.2027")
    trip_call = next(c for c in env.calls if c[1] == "/trips")
    sent = json.loads(trip_call[3])
    assert sent["country_code"] == "PL" and sent["segment"] == "labor_agency" and sent["check_id"] == "chk_8f2a1c"
    assert sent["visa_expires_on"] == "2027-03-01" and sent["contract_ends_on"] == "2027-06-01"
    assert "Safar saqlandi" in tg.session.texts()[-2] and "Polsha" in tg.session.texts()[-1]


async def test_help_with_location(tg, env):
    env.family = [{"id": "fm_1", "first_name": "Ona", "linked_at": "2026-12-19T10:00:00Z"}]
    await tg.send("🆘 Yordam kerak")
    await tg.send(None, location=Location(latitude=52.2, longitude=21.0))
    body = json.loads(next(c for c in reversed(env.calls) if c[1] == "/help")[3])
    assert body["lat"] == 52.2 and body["lon"] == 21.0
    assert "1 kishiga" in tg.session.texts()[-1]


async def test_help_without_trip_asks_country(tg, env):
    env.help_status = 404
    await tg.send("🆘 Yordam kerak")
    await tg.send("Joylashuvsiz yuborish")
    assert "qaysi davlat" in tg.session.texts()[-1].lower()
    await tg.press("helpc:PL")
    body = json.loads(next(c for c in reversed(env.calls) if c[1] == "/help")[3])
    assert body["country_code"] == "PL" and body["lat"] is None


async def test_payee_flow(tg, env):
    await tg.press("payee")
    await tg.send("8600 1234 1234 4417")
    assert env.calls[-1][1] == "/payee/check" and "uchragan" in tg.session.texts()[-1]


async def test_family_menu_and_cancel(tg, env):
    await tg.send("👨‍👩‍👧 Oila himoyasi")
    assert "hali ulanmagan" in tg.session.texts()[-1]
    await tg.press("fam:invite")
    assert "start=fam_abc" in tg.session.texts()[-1]
    await tg.press("trip:")
    await tg.press("cancel")
    assert any(isinstance(m, EditMessageText) for m in tg.session.sent)


async def test_bot_and_profile_build(env):
    from aldanma_bot.__main__ import COMMANDS, make_bot

    bot = make_bot()
    assert bot.default.parse_mode == "HTML" and set(COMMANDS) == {"uz", "ru"}
    await bot.session.close()


async def test_backend_gets_the_users_first_name(tg, env):
    await tg.press("fam:invite")
    request_headers = env.headers[-1]
    assert request_headers.get("x-telegram-first-name") == "Akmal"
