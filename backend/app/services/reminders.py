"""Trip reminders: visa expiry and contract end, 30 / 7 / 1 days before. Sent once each (dedup key).

Runs inside the API process (hourly loop, see app.main) or by hand:
    uv run python -m app.services.reminders
"""

import asyncio
import logging
from datetime import date

from sqlalchemy.orm import Session

from app.data.countries import country_name
from app.db.models import Trip, User
from app.services import notify
from app.services.personal import trip_status

log = logging.getLogger("aldanma.reminders")

DAYS_BEFORE = (30, 7, 1)
T = {
    "visa": {
        "uz": "⏰ {country}: vizangiz muddati {days} kundan keyin tugaydi ({when}). Uzaytirish yoki qaytishni oldindan rejalashtiring.",
        "ru": "⏰ {country}: срок вашей визы истекает через {days} дн. ({when}). Заранее спланируйте продление или возвращение.",
    },
    "contract": {
        "uz": "⏰ {country}: mehnat shartnomangiz {days} kundan keyin tugaydi ({when}). Oxirgi oylik va hujjatlaringizni tekshiring.",
        "ru": "⏰ {country}: ваш трудовой договор заканчивается через {days} дн. ({when}). Проверьте последнюю зарплату и документы.",
    },
}


def due(trip: Trip, today: date) -> list[tuple[str, int, date]]:
    out = []
    for kind, when in (("visa", trip.visa_expires_on), ("contract", trip.contract_ends_on)):
        days = (when - today).days
        if days in DAYS_BEFORE:
            out.append((kind, days, when))
    return out


def run(db: Session, today: date | None = None) -> int:
    today = today or date.today()
    sent = 0
    for trip in db.query(Trip).all():
        if trip_status(trip, today) == "returned":
            continue
        user = db.get(User, trip.user_id)
        lang = user.lang if user else "uz"
        for kind, days, when in due(trip, today):
            text = T[kind][lang].format(country=country_name(trip.country_code, lang), days=days,
                                        when=when.strftime("%d.%m.%Y"))
            sent += notify.send(db, trip.user_id, text, "reminder", ref=trip.id,
                                dedup_key=f"reminder:{trip.id}:{kind}:{days}")
    if sent:
        log.info("reminders sent: %d", sent)
    return sent


async def loop(every_seconds: int = 3600) -> None:
    from app.db.session import get_sessionmaker

    while True:
        try:
            with get_sessionmaker()() as db:
                await asyncio.to_thread(run, db)
        except Exception:
            log.exception("reminder run failed")
        await asyncio.sleep(every_seconds)


if __name__ == "__main__":
    from app.db.session import get_sessionmaker

    with get_sessionmaker()() as session:
        print("sent:", run(session))
