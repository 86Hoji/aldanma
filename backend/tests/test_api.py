import json
import time

from app.engine.normalize import mask_card, mask_phone, normalize_phone
from app.telegram_auth import sign_init_data

from .conftest import BOT_TOKEN, INTERNAL_TOKEN

API = "/api/v1"


def init_data(user_id=42, first_name="Akmal", auth_date=None):
    fields = {
        "auth_date": str(auth_date or int(time.time())),
        "query_id": "AAH",
        "user": json.dumps({"id": user_id, "first_name": first_name}),
    }
    return sign_init_data(fields, BOT_TOKEN)


def test_openapi_at_root(client):
    r = client.get("/openapi.json")
    assert r.status_code == 200
    paths = r.json()["paths"]
    for p in ["/check", "/checks/{check_id}", "/agencies", "/graph/demo", "/countries/{iso2}",
              "/payee/check", "/trips", "/trips/me", "/family/invite", "/family/me", "/family/share",
              "/help", "/stats", "/datasets", "/datasets/{name}", "/meta"]:
        assert API + p in paths, p


def test_check_runs_engine(client):
    r = client.post(f"{API}/check", data={"text": "Tailandga ish, bilet bepul, turistik viza", "source": "web"})
    assert r.status_code == 200
    body = r.json()
    assert body["risk"]["level"] in ("red", "high") and body["country"]["code"] == "TH"
    assert client.get(f"{API}/checks/{body['id']}").json()["id"] == body["id"]
    assert client.get(f"{API}/checks/chk_8f2a1c").json()["id"] == "chk_8f2a1c"  # fixture ids still resolve


def test_check_errors(client):
    r = client.post(f"{API}/check", data={"source": "web"})
    assert r.status_code == 400 and r.json()["error"]["code"] == "bad_request"
    r = client.post(f"{API}/check", data={"text": "x"})  # source missing
    assert r.json()["error"]["code"] == "bad_request"
    r = client.post(f"{API}/check", data={"source": "web"}, files={"file": ("a.txt", b"hi", "text/plain")})
    assert r.status_code == 415 and r.json()["error"]["code"] == "unsupported_input"
    r = client.post(f"{API}/check", data={"source": "web"}, files={"file": ("a.png", b"\x89PNG", "image/png")})
    assert r.status_code == 200


def test_not_found_shape_and_lang(client):
    r = client.get(f"{API}/checks/chk_nope?lang=ru")
    assert r.status_code == 404
    assert r.json() == {"error": {"code": "not_found", "message": "Не найдено"}}
    assert client.get(f"{API}/no/such/route").json()["error"]["code"] == "not_found"


def test_public_endpoints(client):
    assert client.get(f"{API}/graph/demo").json()["is_demo"] is True
    pl = client.get(f"{API}/countries/pl").json()
    assert pl["code"] == "PL" and pl["hotline"] == "1282" and "elchixona" in pl["embassy"]["name"].lower()
    th = client.get(f"{API}/countries/TH?lang=ru").json()
    assert th["name"] == "Таиланд" and th["warnings"] and th["embassy"]["phone"].startswith("+66")
    us = client.get(f"{API}/countries/US").json()
    assert "BMT" not in us["embassy"]["name"]  # the UN mission is not a consular office
    assert client.get(f"{API}/countries/XX").status_code == 404
    lt = client.get(f"{API}/countries/LT").json()  # no Uzbek mission: served from Riga
    assert lt["embassy"] is None and lt["fallback"]["via_country"] == "LV" and "Riga" not in lt["fallback"]["text"]
    mm = client.get(f"{API}/countries/MM?lang=ru").json()
    assert mm["fallback"]["via_country"] == "TH" and mm["warnings"]
    cz = client.get(f"{API}/countries/CZ").json()
    assert cz["fallback"]["via_country"] is None and "1282" in cz["fallback"]["text"]
    assert client.get(f"{API}/countries/LV").json()["consular_district"] == ["LV", "LT", "EE", "FI"]
    meta = client.get(f"{API}/meta").json()
    assert meta["version"] == "0.1.0" and meta["llm"] == "ok" and meta["data_as_of"] == "2026-12-19"


def test_payee(client):
    r = client.post(f"{API}/payee/check", json={"value": "8600 1234 1234 4417", "type": "card"}).json()
    assert r["masked"] == "8600 **** **** 4417" and r["seen_count"] == 0  # no complaint ads loaded yet
    r = client.post(f"{API}/payee/check?lang=ru", json={"value": "+998 93 000 00 00", "type": "phone"}).json()
    assert r["seen_count"] == 0 and r["risk_level"] == "green" and r["masked"] == "+998 93 *** ** 00"


def test_auth_required(client):
    assert client.get(f"{API}/trips/me").status_code == 401
    assert client.get(f"{API}/trips/me", headers={"X-Telegram-Init-Data": "user=1&hash=bad"}).status_code == 401
    assert client.get(f"{API}/trips/me", headers={"X-Internal-Token": "wrong"}).status_code == 401
    old = init_data(auth_date=int(time.time()) - 3 * 86400)
    assert client.get(f"{API}/trips/me", headers={"X-Telegram-Init-Data": old}).status_code == 401


def test_trips_miniapp_and_bot_see_same_user(client):
    trip = {"country_code": "pl", "segment": "labor_agency", "visa_expires_on": "2027-03-01",
            "contract_ends_on": "2027-06-01"}
    r = client.post(f"{API}/trips", json=trip, headers={"X-Telegram-Init-Data": init_data(user_id=7)})
    assert r.status_code == 200
    assert r.json()["country_code"] == "PL" and r.json()["status"] == "planned" and r.json()["check_id"] is None

    bot = {"X-Internal-Token": INTERNAL_TOKEN}
    assert len(client.get(f"{API}/trips/me?telegram_user_id=7", headers=bot).json()) == 1
    assert client.get(f"{API}/trips/me", headers=bot).status_code == 400  # bot must say who
    r = client.post(f"{API}/trips", json={**trip, "telegram_user_id": 7}, headers=bot)
    assert r.status_code == 200
    assert len(client.get(f"{API}/trips/me", headers={"X-Telegram-Init-Data": init_data(user_id=7)}).json()) == 2


def test_family_and_help(client):
    h = {"X-Telegram-Init-Data": init_data()}
    inv = client.post(f"{API}/family/invite", headers=h).json()
    assert inv["deep_link"].startswith("https://t.me/") and "?start=fam_" in inv["deep_link"]
    assert client.get(f"{API}/family/me", headers=h).json() == {"members": []}
    assert client.post(f"{API}/family/share", json={"check_id": "chk_8f2a1c"}, headers=h).json() == {"sent_to": 0}
    assert client.post(f"{API}/family/share", json={"check_id": "chk_x"}, headers=h).status_code == 404

    r = client.post(f"{API}/help", json={"country_code": "PL", "lat": None, "lon": None, "message": None}, headers=h)
    assert r.status_code == 200 and r.json()["country"]["code"] == "PL" and r.json()["steps"]
    assert "Warsaw" in r.json()["country"]["embassy"]["address"]
    r = client.post(f"{API}/help?lang=ru", json={"country_code": "TH", "lat": 13.7, "lon": 100.5, "message": None},
                    headers=h)
    assert r.json()["country"]["name"] == "Таиланд" and "Bangkok" in r.json()["country"]["embassy"]["name"] + \
        r.json()["country"]["embassy"]["address"] + r.json()["country"]["embassy"]["url"]


def test_cors(client):
    r = client.options(f"{API}/check", headers={"Origin": "http://localhost:5173", "Access-Control-Request-Method": "POST"})
    assert r.headers["access-control-allow-origin"] == "http://localhost:5173"


def test_normalize():
    assert normalize_phone("90 123-45-67") == "+998901234567"
    assert mask_phone("+998901234567") == "+998 90 *** ** 67"
    assert mask_card("8600123412344417") == "8600 **** **** 4417"


def test_stats_counts_serious_risk_and_unlicensed(client):
    from app.engine.extract import extract_regex  # noqa: F401  (fake LLM reads with the regex extractor)

    before = client.get(f"{API}/stats").json()
    client.post(f"{API}/check", data={"text": "TAILANDGA ISHGA! Bilet bepul! Turistik viza. Oldindan 1500$ kartaga "
                                              "8600 1234 1234 4417. Joylar tugayapti!", "source": "web"})
    after = client.get(f"{API}/stats").json()
    assert after["ads_checked"] == before["ads_checked"] + 1
    assert after["ads_serious_risk"] == before["ads_serious_risk"] + 1
    assert after["ads_unlicensed"] == before["ads_unlicensed"] + 1
    assert after["ads_unlicensed"] <= after["ads_checked"]
