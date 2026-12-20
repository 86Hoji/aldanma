"""The /check engine with a fake LLM: rules decide, the LLM only reads."""

import io

from app.engine import rules
from app.engine.extract import Extraction, extract_regex
from app.engine.segment import detect

API = "/api/v1"

THAILAND = ("TAILANDGA ISHGA TAKLIF! Bilet bepul! Turistik viza bilan olib ketamiz. Hujjatlar uchun oldindan 1500$ — "
            "karta 8600 1234 1234 4417 ga. Joylar tugayapti! Global Work Group, tel: +998 90 123 45 67")
WAT = "Work and Travel USA 2027! Homiy: American Dream Exchange Inc. Narxi 2800$, kartaga 9860 1111 2222 3333."
LICENSED = ("Viza master xususiy bandlik agentligi Polshaga ishga taklif qiladi. Ish vizasi bilan. "
            "Shartnoma ketishdan oldin beriladi.")


def post(client, text, lang="uz", **extra):
    return client.post(f"{API}/check", data={"text": text, "source": "web", "lang": lang, **extra})


def test_regex_fallback_reads_basic_facts():
    ex = extract_regex(THAILAND)
    assert ex.country_code == "TH" and ex.cards == ["8600123412344417"] and ex.phones == ["+998901234567"]
    assert ex.amount == 1500 and ex.currency == "USD" and ex.visa_type == "tourist"
    assert {"free_ticket", "time_pressure"} <= set(ex.pressure) and ex.asks_money


def test_thailand_ad_is_red_with_sources(client, fake_llm):
    fake_llm.responses["TAILAND"] = {"agency_name": "Global Work Group", "segment": "labor_agency",
                                     "payment_method": "personal_card"}
    body = post(client, THAILAND).json()
    assert body["risk"]["level"] == "red" and body["segment"] == "labor_agency"
    assert body["risk"]["title"].startswith("Jiddiy xavf")
    assert body["risk"]["summary"] == ("Agentlik reestrda yoʻq, pul depozit va shartnomasiz shaxsiy kartaga "
                                       "soʻralmoqda, Tailand — Myanmaga olib ketish sxemasi.")
    codes = {f["code"] for f in body["flags"]}
    assert {"not_in_registry", "payment_outside_deposit", "personal_card", "tourist_visa", "trap_country"} <= codes
    assert body["extracted"]["cards"] == ["8600 **** **** 4417"]  # never unmasked
    assert "8600123412344417" not in str(body)
    assert body["country_warning"]["source"]["url"].startswith("https://kun.uz")
    assert body["law"]["source"]["url"] == rules.ZRU_501
    assert body["data_as_of"] == "2026-12-19"
    assert all(a["type"] == "agency" for a in body["alternatives"])
    scores = [a["rating"] for a in body["alternatives"]]
    assert scores  # ordered by the official rating, highest first
    assert "firibgar" not in str(body).lower() or "firibgarlik belgilari" in str(body).lower()


def test_alternatives_follow_official_rating_only(client, fake_llm):
    from app.db.models import Agency
    from app.db.session import get_sessionmaker

    fake_llm.responses["TAILAND"] = {"agency_name": "Global Work Group", "segment": "labor_agency"}
    ids = [a["id"] for a in post(client, THAILAND).json()["alternatives"]]
    with get_sessionmaker()() as db:
        top = (db.query(Agency).filter(Agency.in_registry.is_(True), Agency.status == "active",
                                       Agency.rating_score.is_not(None)).order_by(Agency.rating_score.desc()).limit(3))
        assert ids == [a.id for a in top]


def test_licensed_agency_is_green_never_safe(client, fake_llm):
    fake_llm.responses["Viza master"] = {"agency_name": "Viza master", "segment": "labor_agency", "country_code": "PL",
                                         "visa_type": "work", "contract_before_departure": "yes", "amount": None,
                                         "asks_payment_before_departure": False}
    body = post(client, LICENSED, lang="ru").json()
    assert body["risk"]["level"] == "green"
    assert "безопас" not in body["risk"]["title"].lower() and body["risk"]["title"] == "Серьёзных признаков нет"
    assert body["facts"][0]["key"] == "registry" and body["facts"][0]["status"] == "ok"
    assert all(a["id"] != body["facts"][0].get("id") for a in body["alternatives"])
    assert body["country"] == {"code": "PL", "name": "Польша"}


def test_wat_unlisted_sponsor_is_red_but_price_alone_is_not(client, fake_llm):
    fake_llm.responses["Work and Travel"] = {"sponsor": "American Dream Exchange Inc", "segment": "wat_usa",
                                             "country_code": "US", "payment_method": "company_account"}
    body = post(client, WAT).json()
    codes = {f["code"]: f["weight"] for f in body["flags"]}
    assert body["segment"] == "wat_usa" and codes["sponsor_not_listed"] == "red"
    assert "price_above_official" not in codes
    assert body["honest_price"]["items"] and body["alternatives"][0]["type"] == "program"

    fake_llm.responses["Work and Travel"] = {"sponsor": "CIEE", "segment": "wat_usa", "country_code": "US",
                                             "payment_method": "company_account", "amount": None,
                                             "asks_payment_before_departure": False, "cards": []}
    body = post(client, WAT + " CIEE").json()
    assert next(f for f in body["facts"] if f["key"] == "sponsor_list")["status"] == "ok"


def test_not_about_work_abroad_is_unknown(client):
    body = post(client, "Sotiladi: Cobalt 2019, oq rang, narxi kelishiladi").json()
    assert body["risk"]["level"] == "unknown" and body["flags"] == [] and body["facts"] == []


def test_cache_by_input_and_stats(client, fake_llm):
    before = client.get(f"{API}/stats").json()
    text = "Polshaga ish, oldindan 500$ kartaga 8600 0000 1111 2222"
    first = post(client, text).json()
    calls = fake_llm.calls
    again = post(client, "  " + text.upper() + " ").json()  # same ad, different spacing / case
    assert again["id"] == first["id"] and fake_llm.calls == calls
    assert client.get(f"{API}/checks/{first['id']}").json()["id"] == first["id"]
    after = client.get(f"{API}/stats").json()
    assert after["ads_checked"] == before["ads_checked"] + 1
    assert after["ads_asking_money"] == before["ads_asking_money"] + 1


def test_llm_down_text_falls_back_image_fails(client, fake_llm):
    fake_llm.fail = True
    body = post(client, "Tailandga ish, turistik viza, kartaga 8600 5555 6666 7777, 1000$").json()
    assert body["risk"]["level"] == "red"
    r = client.post(f"{API}/check", data={"source": "web"}, files={"file": ("a.png", b"\x89PNG-new", "image/png")})
    assert r.status_code == 422 and r.json()["error"]["code"] == "ocr_failed"
    assert client.get(f"{API}/meta").json()["llm"] in ("ok", "degraded", "down")


def test_image_goes_to_the_vision_model(client, fake_llm):
    r = client.post(f"{API}/check", data={"source": "bot"}, files={"file": ("ad.jpg", b"\xff\xd8jpeg", "image/jpeg")})
    assert r.status_code == 200 and r.json()["country"]["code"] == "TH"


def test_pdf_with_text_layer(client):
    import pymupdf

    doc = pymupdf.open()
    doc.new_page().insert_text((72, 72), "Tailandga ish! Turistik viza bilan. Oldindan 1500$ kartaga 8600 1234 1234 9999")
    pdf = doc.tobytes()
    r = client.post(f"{API}/check", data={"source": "web"}, files={"file": ("ad.pdf", io.BytesIO(pdf), "application/pdf")})
    assert r.status_code == 200 and r.json()["extracted"]["cards"] == ["8600 **** **** 9999"]


def test_url_must_be_public_telegram_post(client):
    r = client.post(f"{API}/check", data={"source": "web", "url": "https://example.com/job"})
    assert r.status_code == 415 and r.json()["error"]["code"] == "unsupported_input"


def test_segment_keywords_beat_llm_guess():
    base = extract_regex("Work and Travel USA, J-1").model_dump()
    ex = Extraction.model_validate({**base, "segment": "labor_agency", "is_about_work_abroad": True})
    assert detect(ex) == "wat_usa"
    ex = Extraction.model_validate({**base, "ad_text": "Koreyaga EPS-TOPIK orqali", "segment": "labor_agency",
                                    "is_about_work_abroad": True, "country_code": "KR"})
    assert detect(ex) == "korea_eps"


def test_verdict_logic():
    from app.models.check import Flag

    f = lambda w: Flag(code="x", weight=w, text="", source=None)  # noqa: E731
    assert rules.verdict([f("high"), f("high")], True) == "red"
    assert rules.verdict([f("high"), f("medium")], True) == "high"
    assert rules.verdict([f("warning")], True) == "green"
    assert rules.verdict([], False) == "unknown"


def test_every_rule_has_both_languages():
    for rule in rules.RULES:
        assert rule.text["uz"] and rule.text["ru"] and rule.weight in ("red", "high", "medium", "warning")
        assert "firibgar " not in rule.text["uz"].lower() and "мошенник" not in rule.text["ru"].lower()


def test_licensed_agency_asking_money_by_contract_is_not_red(client, fake_llm):
    fake_llm.responses["Viza master"] = {"agency_name": "Viza master", "segment": "labor_agency", "country_code": "PL",
                                         "visa_type": "work", "amount": 300, "currency": "USD",
                                         "payment_method": "company_account", "contract_before_departure": "yes",
                                         "asks_payment_before_departure": True, "cards": []}
    body = post(client, LICENSED + " Xizmat haqi 300$, shartnoma bo'yicha bank orqali.").json()
    codes = {f["code"] for f in body["flags"]}
    assert body["risk"]["level"] == "green" and "payment_outside_deposit" not in codes
    assert any(f["key"] == "contract_registration" for f in body["facts"])


def test_law_source_follows_language(client, fake_llm):
    fake_llm.responses["TAILAND"] = {"agency_name": "Global Work Group", "segment": "labor_agency",
                                     "payment_method": "personal_card"}
    body = post(client, THAILAND, lang="ru").json()
    assert body["law"]["source"]["url"] == rules.ZRU_501_RU and "ЗРУ-1095" in body["law"]["article"]


def test_titles_start_with_level_label_and_no_ban_wording():
    for level, label in rules.LABELS.items():
        assert label["uz"] and label["ru"], level
    for phrase in rules.SHORT.values():
        joined = (phrase["uz"] + phrase["ru"]).lower()
        assert "taqiq" not in joined and "запрещ" not in joined and "мошенни" not in joined


def test_ad_already_in_the_base_does_not_count_itself(client, fake_llm):
    import json

    from app.config import BACKEND_DIR

    ads = json.loads((BACKEND_DIR / "data" / "clean" / "ads.json").read_text(encoding="utf-8"))
    ad = next(a for a in ads if a["id"] == "ad_migratsiya_uzbekistan_8667")
    phone = ad["phones"][0]
    others = [a for a in ads if a["is_complaint"] and phone in a["phones"] and a["id"] != ad["id"]]
    fake_llm.responses["EURO"] = {"agency_name": "EURO_GLOBAL", "segment": "labor_agency", "phones": [phone],
                                  "country_code": "PL", "is_about_work_abroad": True}
    body = post(client, ad["text"]).json()
    assert body["payee"]["seen_count"] == len(others) > 0


def test_state_agency_program_is_not_a_private_agency_without_licence(client, fake_llm):
    text = ("XORVATIYADA QURILISH SOHASIDA ISHLASH IMKONIYATI! Migratsiya agentligi va Xorvatiyaning BBR Adria d.o.o. "
            "kompaniyasi hamkorligida. Batafsil: 1282")
    fake_llm.responses["BBR Adria"] = {"agency_name": "BBR Adria d.o.o.", "segment": "labor_agency",
                                       "country_code": "HR", "is_about_work_abroad": True}
    body = post(client, text).json()
    assert "not_in_registry" not in {f["code"] for f in body["flags"]}
    assert next(f for f in body["facts"] if f["key"] == "registry")["status"] == "unknown"
    # claiming the state agency does not excuse payment to a card
    fake_llm.responses["BBR Adria"] |= {"asks_money": True, "payment_method": "personal_card"}
    body = post(client, text + " To'lov kartaga 8600 1234 1234 4417").json()
    assert body["risk"]["level"] == "red"


def test_foreign_employer_hiring_directly_needs_no_uzbek_licence(client, fake_llm):
    fake_llm.responses["QATAR"] = {"agency_name": "Qatar Airways", "agency_role": "employer", "segment": "labor_agency",
                                   "country_code": "QA", "is_about_work_abroad": True}
    body = post(client, "QATAR AIRWAYS Customer Service Agent lavozimiga ishga taklif etmoqda").json()
    assert "not_in_registry" not in {f["code"] for f in body["flags"]}
    assert "ish beruvchi" in next(f for f in body["facts"] if f["key"] == "registry")["text"]


def test_reception_job_in_bulgaria_is_not_korea_eps():
    ex = extract_regex("BOLGARIYADA ISH BOR! Resepshn, ofitsiant. Sizdan faqat boshida pasport va shartnoma uchun tolov")
    assert detect(ex.model_copy(update={"segment": "korea_eps", "country_code": "BG"})) == "labor_agency"
    eps = extract_regex("Koreyaga EPS-TOPIK orqali ishga, tanlovga yordam 1200$")
    assert detect(eps) == "korea_eps"


def test_wat_shows_refundable_fee_and_ru_rating(client, fake_llm):
    fake_llm.responses["American Dream"] = {"segment": "wat_usa", "sponsor": "American Dream Exchange Inc.",
                                            "country_code": "US", "is_about_work_abroad": True}
    body = post(client, WAT).json()
    assert "$470" in body["honest_price"]["text"] and len(body["honest_price"]["items"]) == 3
    assert "vistor" not in str(body)
    fake_llm.responses["Viza master"] = {"agency_name": "Viza master", "segment": "labor_agency", "country_code": "PL"}
    ru = post(client, LICENSED, lang="ru").json()
    rating = next(f for f in ru["facts"] if f["key"] == "rating")["text"]
    assert "хороший" in rating and "yaxshi" not in str(ru["alternatives"])
