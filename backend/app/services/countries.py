"""Country card (GET /countries/{iso2}, POST /help): mission contacts from the MFA data, rules, warnings."""

from sqlalchemy.orm import Session

from app.data.countries import NAMES, country_name
from app.db.models import Consulate, CountryWarning
from app.models import CountryCard
from app.models.country import ConsularFallback, Embassy, Mrc

HOTLINE = "1282"
AGENCY_PHONE = "+998 71 202-33-55"
MRC = {"name": {"uz": "Migratsiya agentligi", "ru": "Агентство миграции"}, "url": "https://gov.uz/oz/migration"}

RULES = {
    "uz": [
        "Pasportingizni ish beruvchiga yoki vositachiga bermang",
        "Mehnat shartnomasini ketishdan oldin, o'zingiz tushunadigan tilda oling",
        "Ish vizasi bilan boring: turistik viza bilan ishlash noqonuniy",
        f"Muammo bo'lsa: Migratsiya agentligi {HOTLINE} (chet eldan {AGENCY_PHONE})",
        "Elchixona yoki konsullik telefonini saqlab qo'ying",
    ],
    "ru": [
        "Не отдавайте паспорт работодателю или посреднику",
        "Получите трудовой договор до отъезда, на понятном вам языке",
        "Езжайте по рабочей визе: работать по туристической визе незаконно",
        f"Если возникла проблема: Агентство миграции {HOTLINE} (из-за рубежа {AGENCY_PHONE})",
        "Сохраните телефон посольства или консульства",
    ],
}

HELP_STEPS = {
    "uz": [
        "Xavfsiz joyga o'ting va telefoningizni zaryadda saqlang",
        "{mission}: {phone}",
        f"Migratsiya agentligi: {HOTLINE}, chet eldan {AGENCY_PHONE}",
        "Pasportingiz boshqa odamda bo'lsa — buni elchixonaga ayting",
        "Oilangizga xabar yuborildi: ular siz bilan bog'lanadi",
    ],
    "ru": [
        "Перейдите в безопасное место и держите телефон заряженным",
        "{mission}: {phone}",
        f"Агентство миграции: {HOTLINE}, из-за рубежа {AGENCY_PHONE}",
        "Если ваш паспорт у другого человека — сообщите об этом в посольство",
        "Вашей семье отправлено сообщение: с вами свяжутся",
    ],
}

# Countries with no Uzbek mission that another mission serves. The MFA data has no districts, so each
# entry here is hand-checked, with its source. Anything not listed falls back to the Migration Agency.
CONSULAR_DISTRICTS: dict[str, tuple[tuple[str, ...], str]] = {
    "LV": (("LT", "EE", "FI"), "https://kun.uz/en/news/2025/02/14/uzbekistans-ambassador-to-latvia-extends-mission-to-lithuania"),
    "TH": (("KH", "LA", "MM"), "https://gov.uz/en/mfa/sections/view/54966"),
}

FALLBACK = {
    "via": {
        "uz": "{country}da O'zbekiston elchixonasi yo'q. {country} — {via}dagi vakolatxonaning konsullik okrugida: {mission}. Pasport, ish haqi yoki qaytish masalasida shu yerga murojaat qiling.",
        "ru": "В стране {country} нет посольства Узбекистана. Её обслуживает представительство в стране {via}: {mission}. По паспорту, зарплате или возвращению обращайтесь туда.",
    },
    "none": {
        "uz": f"{{country}}da O'zbekiston elchixonasi yo'q. Muammo bo'lsa: Migratsiya agentligi {HOTLINE} (chet eldan {AGENCY_PHONE}).",
        "ru": f"В стране {{country}} нет посольства Узбекистана. Если проблема: Агентство миграции {HOTLINE} (из-за рубежа {AGENCY_PHONE}).",
    },
}

KIND_ORDER = {"embassy": 0, "consulate": 1, "other": 2}


def missions(db: Session, iso2: str) -> list[Consulate]:
    rows = db.query(Consulate).filter(Consulate.country_code == iso2.upper()).all()
    return sorted((r for r in rows if r.kind != "other"), key=lambda r: (KIND_ORDER[r.kind], r.mission_id))


def covering_mission(iso2: str) -> str | None:
    for mission_country, (covered, _source) in CONSULAR_DISTRICTS.items():
        if iso2 in covered:
            return mission_country
    return None


def _embassy(row: Consulate) -> Embassy:
    return Embassy(name=row.name, address=row.address, phone=row.phone, url=row.url or row.source_url)


def country_card(db: Session, iso2: str, lang: str = "uz") -> CountryCard | None:
    """Card for any country we know: its own mission, or a fallback (covering mission / hotline)."""
    code = iso2.upper()
    if code not in NAMES:
        return None
    warnings = [w.text_ru if lang == "ru" else w.text_uz
                for w in db.query(CountryWarning).filter(CountryWarning.country_code == code)]
    found = missions(db, code)
    embassy, fallback = (_embassy(found[0]), None) if found else (None, _fallback(db, code, lang))
    district = [code, *CONSULAR_DISTRICTS.get(code, ((), ""))[0]] if found else []
    return CountryCard(
        code=code,
        name=country_name(code, lang),
        embassy=embassy,
        fallback=fallback,
        consular_district=district,
        hotline=HOTLINE,
        mrc=Mrc(name=MRC["name"][lang], url=MRC["url"]),
        rules=RULES[lang],
        warnings=warnings,
    )


def _fallback(db: Session, code: str, lang: str) -> ConsularFallback:
    via = covering_mission(code)
    rows = missions(db, via) if via else []
    if rows:
        m = rows[0]
        text = FALLBACK["via"][lang].format(country=country_name(code, lang), via=country_name(via, lang),
                                            mission=m.name)
        return ConsularFallback(text=text, via_country=via, phone=m.phone, url=m.url or m.source_url)
    text = FALLBACK["none"][lang].format(country=country_name(code, lang))
    return ConsularFallback(text=text, via_country=None, phone=AGENCY_PHONE, url=MRC["url"])


def contact(card: CountryCard, lang: str) -> tuple[str, str]:
    """(who, phone) to call: the mission in the country, the covering mission, or the Migration Agency."""
    if card.embassy:
        return card.embassy.name, card.embassy.phone
    assert card.fallback is not None
    if card.fallback.via_country:
        suffix = " (представительство Узбекистана)" if lang == "ru" else "dagi O'zbekiston vakolatxonasi"
        return country_name(card.fallback.via_country, lang) + suffix, card.fallback.phone
    return MRC["name"][lang], card.fallback.phone


def help_steps(card: CountryCard, lang: str, family_notified: bool) -> list[str]:
    who, phone = contact(card, lang)
    steps = [s.format(mission=who, phone=phone) for s in HELP_STEPS[lang]]
    if card.fallback:
        steps.insert(1, card.fallback.text)
    return steps if family_notified else steps[:-1]
