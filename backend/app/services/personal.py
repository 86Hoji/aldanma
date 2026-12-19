"""Users, trips, family shield, help. Personal data is kept to what the features need."""

import secrets
from collections.abc import Callable
from datetime import UTC, date, datetime, timedelta

from sqlalchemy.orm import Session

from app.config import get_settings
from app.db.models import FamilyInvite, FamilyLink, Trip, User
from app.errors import ApiError
from app.models import CheckResult, CountryCard
from app.models import FamilyMember as FamilyMemberOut
from app.models import Trip as TripOut
from app.models import TripCreate
from app.models.common import Lang
from app.services import notify
from app.services.countries import contact

INVITE_TTL = timedelta(hours=24)

T = {
    "share": {
        "uz": "{name} sizga e'lon tekshiruvini yubordi.\n\n{title}\n{summary}",
        "ru": "{name} отправил(а) вам проверку объявления.\n\n{title}\n{summary}",
    },
    "open": {"uz": "Batafsil", "ru": "Подробнее"},
    "help": {
        "uz": "🆘 {name} yordam so'radi.\nMamlakat: {country}\n{message}Elchixona / konsullik: {mission}, {phone}\nMigratsiya agentligi: 1282",
        "ru": "🆘 {name} просит о помощи.\nСтрана: {country}\n{message}Посольство / консульство: {mission}, {phone}\nАгентство миграции: 1282",
    },
    "help_message": {"uz": "Xabar: {text}\n", "ru": "Сообщение: {text}\n"},
    "linked": {
        "uz": "{name} bilan oila himoyasi ulandi. Endi tekshiruvlar va yordam so'rovlari sizga keladi.",
        "ru": "Семейная защита с {name} подключена. Теперь проверки и просьбы о помощи будут приходить вам.",
    },
    "someone": {"uz": "Oila a'zongiz", "ru": "Ваш родственник"},
    "invite_bad": {"uz": "Taklif havolasi eskirgan yoki ishlatilgan", "ru": "Ссылка-приглашение устарела или уже использована"},
    "invite_self": {"uz": "O'zingizni oilaga qo'sha olmaysiz", "ru": "Нельзя добавить в семью самого себя"},
}


def now() -> datetime:
    return datetime.now(UTC)


def _aware(value: datetime) -> datetime:
    return value if value.tzinfo else value.replace(tzinfo=UTC)  # SQLite drops tzinfo


def touch_user(db: Session, user_id: int, first_name: str | None = None, lang: Lang | None = None) -> User:
    user = db.get(User, user_id)
    if user is None:
        user = User(id=user_id, first_name=first_name, lang=lang or "uz", created_at=now(), updated_at=now())
        db.add(user)
    else:
        if first_name and first_name != user.first_name:
            user.first_name = first_name
        if lang and lang != user.lang:
            user.lang = lang
        user.updated_at = now()
    db.flush()
    return user


def _name(user: User | None, lang: str) -> str:
    return (user.first_name if user and user.first_name else None) or T["someone"][lang]


# ---------- trips ----------


def trip_status(trip: Trip, today: date | None = None) -> str:
    """planned until the user says otherwise; returned once the contract has ended."""
    today = today or date.today()
    if trip.status != "returned" and trip.contract_ends_on < today:
        return "returned"
    return trip.status


def trip_out(trip: Trip) -> TripOut:
    return TripOut(id=trip.id, country_code=trip.country_code, segment=trip.segment, check_id=trip.check_id,
                   visa_expires_on=trip.visa_expires_on, contract_ends_on=trip.contract_ends_on,
                   status=trip_status(trip))


def create_trip(db: Session, user_id: int, body: TripCreate) -> TripOut:
    trip = Trip(id=f"trp_{secrets.token_hex(3)}", user_id=user_id, country_code=body.country_code.upper(),
                segment=body.segment, check_id=body.check_id, visa_expires_on=body.visa_expires_on,
                contract_ends_on=body.contract_ends_on, status="planned", created_at=now())
    db.add(trip)
    db.commit()
    return trip_out(trip)


def my_trips(db: Session, user_id: int) -> list[TripOut]:
    rows = db.query(Trip).filter(Trip.user_id == user_id).order_by(Trip.created_at).all()
    return [trip_out(t) for t in rows]


def current_country(db: Session, user_id: int) -> str | None:
    """Country of the latest trip that is not over: the default for "I need help"."""
    trips = [t for t in db.query(Trip).filter(Trip.user_id == user_id).order_by(Trip.created_at.desc())]
    return next((t.country_code for t in trips if trip_status(t) != "returned"), None)


# ---------- family ----------


def create_invite(db: Session, owner_id: int) -> FamilyInvite:
    code = secrets.token_urlsafe(6).replace("-", "x").replace("_", "y")
    invite = FamilyInvite(code=code, owner_id=owner_id, expires_at=now() + INVITE_TTL)
    db.add(invite)
    db.commit()
    return invite


def invite_link(code: str) -> str:
    return f"https://t.me/{get_settings().bot_username}?start=fam_{code}"


def accept_invite(db: Session, code: str, member_id: int, first_name: str | None, lang: Lang) -> User:
    """The relative pressed the bot's start link. Links both ways; returns the inviter."""
    code = code.removeprefix("fam_")
    invite = db.get(FamilyInvite, code)
    if invite is None or invite.used_by is not None or _aware(invite.expires_at) < now():
        raise ApiError("not_found", T["invite_bad"][lang], lang)
    if invite.owner_id == member_id:
        raise ApiError("bad_request", T["invite_self"][lang], lang)
    member = touch_user(db, member_id, first_name, lang)
    owner = db.get(User, invite.owner_id)
    for a, b in ((invite.owner_id, member_id), (member_id, invite.owner_id)):
        if not db.query(FamilyLink).filter_by(owner_id=a, member_id=b).first():
            db.add(FamilyLink(id=f"fm_{secrets.token_hex(3)}", owner_id=a, member_id=b, linked_at=now()))
    invite.used_by, invite.used_at = member_id, now()
    db.commit()
    notify.send(db, owner.id, T["linked"][owner.lang].format(name=_name(member, owner.lang)), "family_linked",
                ref=code)
    return owner


def members(db: Session, user_id: int) -> list[tuple[FamilyLink, User]]:
    links = db.query(FamilyLink).filter(FamilyLink.owner_id == user_id).order_by(FamilyLink.linked_at).all()
    return [(link, db.get(User, link.member_id)) for link in links]


def members_out(db: Session, user_id: int) -> list[FamilyMemberOut]:
    return [FamilyMemberOut(id=link.id, first_name=(user.first_name if user and user.first_name else "—"),
                            linked_at=_aware(link.linked_at)) for link, user in members(db, user_id)]


def remove_member(db: Session, user_id: int, member_link_id: str, lang: Lang) -> None:
    link = db.get(FamilyLink, member_link_id)
    if link is None or link.owner_id != user_id:
        raise ApiError("not_found", lang=lang)
    back = db.query(FamilyLink).filter_by(owner_id=link.member_id, member_id=user_id).first()
    db.delete(link)
    if back:
        db.delete(back)
    db.commit()


def share_check(db: Session, user_id: int, check: CheckResult) -> int:
    sender = db.get(User, user_id)
    sent = 0
    for _, member in members(db, user_id):
        lang = member.lang
        text = T["share"][lang].format(name=_name(sender, lang), title=check.risk.title, summary=check.risk.summary)
        link = f"https://t.me/{get_settings().bot_username}?start=chk_{check.id.removeprefix('chk_')}"
        sent += notify.send(db, member.id, text, "share", ref=check.id, buttons=[(T["open"][lang], link)])
    return sent


def ask_for_help(db: Session, user_id: int, card_for: Callable[[str], CountryCard], lat: float | None, lon: float | None,
                 message: str | None) -> int:
    """Notify every relative in their own language. The location is forwarded, never stored."""
    person = db.get(User, user_id)
    location = (lat, lon) if lat is not None and lon is not None else None
    sent = 0
    for _, member in members(db, user_id):
        lang = member.lang
        card: CountryCard = card_for(lang)
        who, phone = contact(card, lang)
        text = T["help"][lang].format(
            name=_name(person, lang), country=card.name, mission=who, phone=phone,
            message=T["help_message"][lang].format(text=message.strip()[:500]) if message and message.strip() else "",
        )
        sent += notify.send(db, member.id, text, "help", ref=card.code, location=location)
    return sent
