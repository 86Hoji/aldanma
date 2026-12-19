"""SQLAlchemy tables. Every dataset table has source_url and updated_at.

Director names are never stored: only pseudonymous director keys (see app.data.build.director_key).
"""

import datetime as dt

from sqlalchemy import JSON, BigInteger, Boolean, Date, DateTime, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.orm import DeclarativeBase, Mapped, mapped_column, relationship


class Base(DeclarativeBase):
    pass


class Agency(Base):
    __tablename__ = "agencies"

    id: Mapped[str] = mapped_column(String, primary_key=True)  # ag_<licence no>
    name: Mapped[str] = mapped_column(String)
    name_norm: Mapped[str] = mapped_column(String, index=True)
    license_no: Mapped[str] = mapped_column(String)
    license_date: Mapped[dt.date | None] = mapped_column(Date)
    previous_licenses: Mapped[list[str]] = mapped_column(JSON, default=list)
    address: Mapped[str] = mapped_column(String)
    phones: Mapped[list[str]] = mapped_column(JSON, default=list)
    emails: Mapped[list[str]] = mapped_column(JSON, default=list)
    director_keys: Mapped[list[str]] = mapped_column(JSON, default=list)
    countries: Mapped[list[str]] = mapped_column(JSON, default=list)
    in_registry: Mapped[bool] = mapped_column(Boolean)
    status: Mapped[str] = mapped_column(String)  # active | suspended | revoked
    rating: Mapped[str | None] = mapped_column(String)
    rating_score: Mapped[int | None] = mapped_column(Integer)
    first_seen: Mapped[dt.date] = mapped_column(Date)
    last_seen: Mapped[dt.date] = mapped_column(Date)
    source_url: Mapped[str] = mapped_column(String)
    updated_at: Mapped[dt.date] = mapped_column(Date)

    revocations: Mapped[list["Revocation"]] = relationship(back_populates="agency", order_by="Revocation.date")


class Revocation(Base):
    __tablename__ = "revocations"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    agency_id: Mapped[str | None] = mapped_column(ForeignKey("agencies.id"))
    agency_name: Mapped[str] = mapped_column(String)
    kind: Mapped[str] = mapped_column(String)  # terminated | revoked | suspended
    date: Mapped[dt.date] = mapped_column(Date)
    until: Mapped[dt.date | None] = mapped_column(Date)
    reason_uz: Mapped[str] = mapped_column(Text)
    reason_ru: Mapped[str] = mapped_column(Text)
    source_title: Mapped[str] = mapped_column(String)
    source_url: Mapped[str] = mapped_column(String)
    updated_at: Mapped[dt.date] = mapped_column(Date)

    agency: Mapped[Agency | None] = relationship(back_populates="revocations")


class Rating(Base):
    __tablename__ = "ratings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    agency_id: Mapped[str | None] = mapped_column(ForeignKey("agencies.id"))
    agency_name: Mapped[str] = mapped_column(String)
    match_score: Mapped[float | None] = mapped_column()
    rank: Mapped[int] = mapped_column(Integer)
    score: Mapped[int] = mapped_column(Integer)
    category: Mapped[str] = mapped_column(String)  # namunali | yaxshi | qoniqarli | qoniqarsiz
    period: Mapped[str] = mapped_column(String)
    source_title: Mapped[str] = mapped_column(String)
    source_url: Mapped[str] = mapped_column(String)
    updated_at: Mapped[dt.date] = mapped_column(Date)


class J1Sponsor(Base):
    __tablename__ = "j1_sponsors"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    name: Mapped[str] = mapped_column(String)
    name_norm: Mapped[str] = mapped_column(String, index=True)
    category: Mapped[str] = mapped_column(String)
    address: Mapped[str] = mapped_column(String)
    state: Mapped[str] = mapped_column(String)
    phone: Mapped[str] = mapped_column(String)
    website: Mapped[str] = mapped_column(String)
    source_url: Mapped[str] = mapped_column(String)
    updated_at: Mapped[dt.date] = mapped_column(Date)


class HonestPrice(Base):
    __tablename__ = "honest_prices"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    segment: Mapped[str] = mapped_column(String, index=True)
    label_uz: Mapped[str] = mapped_column(String)
    label_ru: Mapped[str] = mapped_column(String)
    amount: Mapped[float] = mapped_column()
    currency: Mapped[str] = mapped_column(String)
    refundable: Mapped[bool] = mapped_column(Boolean)
    required: Mapped[bool] = mapped_column(Boolean)
    note_uz: Mapped[str | None] = mapped_column(Text)
    note_ru: Mapped[str | None] = mapped_column(Text)
    verified: Mapped[bool] = mapped_column(Boolean)
    source_title: Mapped[str] = mapped_column(String)
    source_url: Mapped[str] = mapped_column(String)
    updated_at: Mapped[dt.date] = mapped_column(Date)


class CountryWarning(Base):
    __tablename__ = "country_warnings"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    country_code: Mapped[str] = mapped_column(String, index=True)
    text_uz: Mapped[str] = mapped_column(Text)
    text_ru: Mapped[str] = mapped_column(Text)
    short_uz: Mapped[str] = mapped_column(String)  # a few words for risk.summary
    short_ru: Mapped[str] = mapped_column(String)
    related_countries: Mapped[list[str]] = mapped_column(JSON, default=list)
    source_title: Mapped[str] = mapped_column(String)
    source_url: Mapped[str] = mapped_column(String)
    updated_at: Mapped[dt.date] = mapped_column(Date)


class Consulate(Base):
    """Uzbek embassies / consulates abroad (MFA). One row per (country, mission)."""

    __tablename__ = "consulates"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    country_code: Mapped[str] = mapped_column(String, index=True)
    mission_id: Mapped[int] = mapped_column(Integer)
    kind: Mapped[str] = mapped_column(String)  # embassy | consulate | other
    name: Mapped[str] = mapped_column(String)
    address: Mapped[str] = mapped_column(String)
    phone: Mapped[str] = mapped_column(String)
    email: Mapped[str] = mapped_column(String)
    url: Mapped[str] = mapped_column(String)
    source_url: Mapped[str] = mapped_column(String)
    updated_at: Mapped[dt.date] = mapped_column(Date)


class Ad(Base):
    """Collected ads (Suraye's set + checked ads): the complaints base for payee / graph matches."""

    __tablename__ = "ads"

    id: Mapped[str] = mapped_column(String, primary_key=True)  # ad_xxx
    text: Mapped[str] = mapped_column(Text)
    channel: Mapped[str | None] = mapped_column(String)
    agency_name: Mapped[str | None] = mapped_column(String)
    phones: Mapped[list[str]] = mapped_column(JSON, default=list)  # normalised +998...
    cards: Mapped[list[str]] = mapped_column(JSON, default=list)  # digits only, never returned unmasked
    asks_money: Mapped[bool] = mapped_column(Boolean, default=False)
    is_complaint: Mapped[bool] = mapped_column(Boolean, default=False)
    source_url: Mapped[str | None] = mapped_column(String)
    updated_at: Mapped[dt.date] = mapped_column(Date)


class Check(Base):
    """Stored CheckResult, keyed by a hash of the normalised input (cache + share links + /stats)."""

    __tablename__ = "checks"

    id: Mapped[str] = mapped_column(String, primary_key=True)
    input_hash: Mapped[str] = mapped_column(String, index=True)
    lang: Mapped[str] = mapped_column(String)
    source: Mapped[str] = mapped_column(String)
    risk_level: Mapped[str] = mapped_column(String)
    asks_money: Mapped[bool] = mapped_column(Boolean, default=False)
    result: Mapped[dict] = mapped_column(JSON)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))


# ---------- personal data (never dropped by seed) ----------
# Kept to the minimum the features need: Telegram id, first name, language, trips, family links.
# Help locations are forwarded to the family and never stored.


class User(Base):
    __tablename__ = "users"

    id: Mapped[int] = mapped_column(BigInteger, primary_key=True)  # Telegram user id
    first_name: Mapped[str | None] = mapped_column(String)
    lang: Mapped[str] = mapped_column(String, default="uz")
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))
    updated_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))


class Trip(Base):
    __tablename__ = "trips"

    id: Mapped[str] = mapped_column(String, primary_key=True)  # trp_xxxxxx
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    country_code: Mapped[str] = mapped_column(String)
    segment: Mapped[str] = mapped_column(String)
    check_id: Mapped[str | None] = mapped_column(String)
    visa_expires_on: Mapped[dt.date] = mapped_column(Date)
    contract_ends_on: Mapped[dt.date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String, default="planned")  # planned | abroad | returned
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))


class FamilyInvite(Base):
    __tablename__ = "family_invites"

    code: Mapped[str] = mapped_column(String, primary_key=True)
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    expires_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))
    used_by: Mapped[int | None] = mapped_column(BigInteger)
    used_at: Mapped[dt.datetime | None] = mapped_column(DateTime(timezone=True))


class FamilyLink(Base):
    """Directed: `member_id` hears about `owner_id` (shared checks, help). Links are created in pairs."""

    __tablename__ = "family_links"
    __table_args__ = (UniqueConstraint("owner_id", "member_id"),)

    id: Mapped[str] = mapped_column(String, primary_key=True)  # fm_xxxxxx
    owner_id: Mapped[int] = mapped_column(ForeignKey("users.id"), index=True)
    member_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    linked_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))


class Notification(Base):
    """Every message the backend sends through the bot: delivery log and reminder de-duplication."""

    __tablename__ = "notifications"
    __table_args__ = (UniqueConstraint("dedup_key"),)

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    chat_id: Mapped[int] = mapped_column(BigInteger, index=True)
    kind: Mapped[str] = mapped_column(String)  # share | help | reminder | family_linked
    ref: Mapped[str | None] = mapped_column(String)  # check id, trip id...
    dedup_key: Mapped[str | None] = mapped_column(String)
    status: Mapped[str] = mapped_column(String)  # sent | failed | skipped
    error: Mapped[str | None] = mapped_column(String)
    created_at: Mapped[dt.datetime] = mapped_column(DateTime(timezone=True))
