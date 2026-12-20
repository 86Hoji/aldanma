"""Trips, family shield, help and reminders: stored in the DB, delivered through the (fake) Bot API."""

from datetime import date, timedelta

from .conftest import INTERNAL_TOKEN
from .test_api import API, init_data

BOT = {"X-Internal-Token": INTERNAL_TOKEN}


def link_family(client, traveller=501, relative=502, relative_lang="uz"):
    inv = client.post(f"{API}/family/invite", headers={"X-Telegram-Init-Data": init_data(user_id=traveller,
                                                                                         first_name="Akmal")}).json()
    code = inv["deep_link"].split("start=")[1]
    r = client.post(f"{API}/internal/family/accept", headers=BOT,
                    json={"code": code, "telegram_user_id": relative, "first_name": "Ona", "lang": relative_lang})
    assert r.status_code == 200 and r.json()["owner_first_name"] == "Akmal"
    return code


def test_family_link_is_mutual_and_single_use(client, telegram):
    code = link_family(client, 511, 512)
    me = client.get(f"{API}/family/me", headers={"X-Telegram-Init-Data": init_data(user_id=511)}).json()
    assert [m["first_name"] for m in me["members"]] == ["Ona"]
    theirs = client.get(f"{API}/family/me?telegram_user_id=512", headers=BOT).json()
    assert [m["first_name"] for m in theirs["members"]] == ["Akmal"]
    assert any(p["chat_id"] == 511 for _, p in telegram)  # the inviter is told the link worked

    again = client.post(f"{API}/internal/family/accept", headers=BOT,
                        json={"code": code, "telegram_user_id": 513, "first_name": "X"})
    assert again.status_code == 404


def test_cannot_accept_own_invite_and_internal_needs_bot_token(client):
    inv = client.post(f"{API}/family/invite", headers={"X-Telegram-Init-Data": init_data(user_id=521)}).json()
    code = inv["deep_link"].split("start=")[1]
    r = client.post(f"{API}/internal/family/accept", headers=BOT, json={"code": code, "telegram_user_id": 521})
    assert r.status_code == 400
    r = client.post(f"{API}/internal/family/accept", headers={"X-Telegram-Init-Data": init_data(user_id=522)},
                    json={"code": code, "telegram_user_id": 522})
    assert r.status_code == 401
    assert "/api/v1/internal/family/accept" not in client.get("/openapi.json").json()["paths"]


def test_share_reaches_relatives_in_their_language(client, telegram):
    link_family(client, 531, 532, relative_lang="ru")
    r = client.post(f"{API}/family/share", json={"check_id": "chk_8f2a1c"},
                    headers={"X-Telegram-Init-Data": init_data(user_id=531, first_name="Akmal")})
    assert r.json() == {"sent_to": 1}
    method, msg = telegram[-1]
    assert msg["chat_id"] == 532 and "Akmal отправил(а)" in msg["text"]
    assert msg["reply_markup"]["inline_keyboard"][0][0]["url"].endswith("start=chk_8f2a1c")


def test_help_notifies_family_with_location_not_stored(client, telegram):
    link_family(client, 541, 542)
    h = {"X-Telegram-Init-Data": init_data(user_id=541, first_name="Akmal")}
    r = client.post(f"{API}/help", headers=h,
                    json={"country_code": "PL", "lat": 52.23, "lon": 21.01, "message": "Pasportimni olib qo'yishdi"})
    body = r.json()
    assert body["notified"] == 1 and body["country"]["code"] == "PL"
    assert any("Oilangizga" in s for s in body["steps"])
    texts = [p for m, p in telegram if p.get("chat_id") == 542]
    assert "🆘 Akmal" in texts[-2]["text"] and "Pasportimni" in texts[-2]["text"] and "Warsaw" not in texts[-2]["text"]
    assert texts[-1] == {"chat_id": 542, "latitude": 52.23, "longitude": 21.01}

    from app.db.models import Notification
    from app.db.session import get_sessionmaker

    with get_sessionmaker()() as db:  # only the fact of the message is logged, not where the person is
        row = db.query(Notification).filter_by(chat_id=542, kind="help").one()
        assert "52.23" not in str(vars(row))


def test_help_without_family_and_blocked_relative(client):
    h = {"X-Telegram-Init-Data": init_data(user_id=551)}
    r = client.post(f"{API}/help", headers=h, json={"country_code": "PL"})
    assert r.json()["notified"] == 0 and not any("Oilangizga" in s for s in r.json()["steps"])
    link_family(client, 552, 666)  # 666 blocked the bot
    r = client.post(f"{API}/help", headers={"X-Telegram-Init-Data": init_data(user_id=552)}, json={"country_code": "PL"})
    assert r.json()["notified"] == 0


def test_help_defaults_to_current_trip_country(client):
    h = {"X-Telegram-Init-Data": init_data(user_id=561)}
    client.post(f"{API}/trips", headers=h, json={"country_code": "kr", "segment": "korea_eps",
                                                 "visa_expires_on": "2028-01-01", "contract_ends_on": "2028-01-01"})
    r = client.post(f"{API}/help", headers=h, json={"country_code": ""})
    assert r.status_code == 200 and r.json()["country"]["code"] == "KR"


def test_trips_persist_and_finish(client):
    h = {"X-Telegram-Init-Data": init_data(user_id=571)}
    past = (date.today() - timedelta(days=3)).isoformat()
    client.post(f"{API}/trips", headers=h, json={"country_code": "TR", "segment": "labor_agency",
                                                 "visa_expires_on": past, "contract_ends_on": past})
    trips = client.get(f"{API}/trips/me", headers=h).json()
    assert trips[0]["status"] == "returned"


def test_reminders_once_per_date(client, telegram):
    from app.db.session import get_sessionmaker
    from app.services import reminders

    today = date(2027, 1, 10)
    h = {"X-Telegram-Init-Data": init_data(user_id=581)}
    client.post(f"{API}/trips?lang=ru", headers=h, json={
        "country_code": "PL", "segment": "labor_agency",
        "visa_expires_on": (today + timedelta(days=7)).isoformat(),
        "contract_ends_on": (today + timedelta(days=30)).isoformat()})
    with get_sessionmaker()() as db:
        reminders.run(db, today)
        reminders.run(db, today)  # second run sends nothing new
    mine = [p["text"] for _, p in telegram if p.get("chat_id") == 581]
    assert len(mine) == 2 and any("визы" in t and "7" in t for t in mine) and any("договор" in t for t in mine)


def test_help_in_country_without_mission(client):
    h = {"X-Telegram-Init-Data": init_data(user_id=591)}
    body = client.post(f"{API}/help", headers=h, json={"country_code": "LT"}).json()
    assert body["country"]["embassy"] is None and any("Latviya" in s for s in body["steps"])


def test_bot_passes_first_name_for_family_messages(client, telegram):
    from urllib.parse import quote

    bot = {"X-Internal-Token": "internal-test"}
    r = client.post(f"{API}/family/invite", json={"telegram_user_id": 7001},
                    headers={**bot, "X-Telegram-First-Name": quote("Акмаль")})
    code = r.json()["deep_link"].rsplit("start=", 1)[1]
    acc = client.post(f"{API}/internal/family/accept", headers=bot,
                      json={"code": code, "telegram_user_id": 7002, "first_name": "Ona"}).json()
    assert acc["owner_first_name"] == "Акмаль"
