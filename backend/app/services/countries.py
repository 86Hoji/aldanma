"""Country card (GET /countries/{iso2}, POST /help): mission contacts from the MFA data, rules, warnings."""

from sqlalchemy.orm import Session

from app.data.countries import country_name
from app.db.models import Consulate, CountryWarning
from app.models import CountryCard
from app.models.country import Embassy, Mrc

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

KIND_ORDER = {"embassy": 0, "consulate": 1, "other": 2}


def missions(db: Session, iso2: str) -> list[Consulate]:
    rows = db.query(Consulate).filter(Consulate.country_code == iso2.upper()).all()
    return sorted((r for r in rows if r.kind != "other"), key=lambda r: (KIND_ORDER[r.kind], r.mission_id))


def country_card(db: Session, iso2: str, lang: str = "uz") -> CountryCard | None:
    found = missions(db, iso2)
    if not found:
        return None
    main = found[0]
    warnings = db.query(CountryWarning).filter(CountryWarning.country_code == iso2.upper()).all()
    return CountryCard(
        code=iso2.upper(),
        name=country_name(iso2, lang),
        embassy=Embassy(name=main.name, address=main.address, phone=main.phone, url=main.url or main.source_url),
        consular_district=[iso2.upper()],
        hotline=HOTLINE,
        mrc=Mrc(name=MRC["name"][lang], url=MRC["url"]),
        rules=RULES[lang],
        warnings=[w.text_ru if lang == "ru" else w.text_uz for w in warnings],
    )


def help_steps(card: CountryCard, lang: str, family_notified: bool) -> list[str]:
    steps = [s.format(mission=card.embassy.name, phone=card.embassy.phone) for s in HELP_STEPS[lang]]
    return steps if family_notified else steps[:-1]
