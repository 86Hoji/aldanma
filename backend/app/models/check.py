from datetime import date, datetime
from typing import Literal

from app.models.common import (
    AlternativeType,
    FactKey,
    FactStatus,
    FlagCode,
    FlagWeight,
    Model,
    Money,
    PaymentMethod,
    Rating,
    RiskLevel,
    Segment,
    Source,
    VisaType,
)
from app.models.graph import Graph


class CountryRef(Model):
    code: str
    name: str


class Risk(Model):
    level: RiskLevel
    title: str
    summary: str


class Extracted(Model):
    agency_name: str | None
    phones: list[str]
    cards: list[str]  # always masked
    amount: Money | None
    payment_method: PaymentMethod | None
    visa_type: VisaType | None
    sponsor: str | None


class Fact(Model):
    key: FactKey
    status: FactStatus
    text: str
    source: Source
    as_of: date


class Law(Model):
    applies: Literal[True]
    article: str
    text: str
    source: Source


class PriceItem(Model):
    label: str
    amount: Money
    refundable: bool


class HonestPrice(Model):
    text: str
    items: list[PriceItem]
    asked: Money | None
    source: Source


class Flag(Model):
    code: FlagCode
    weight: FlagWeight
    text: str
    source: Source | None


class CountryWarning(Model):
    text: str
    source: Source


class Alternative(Model):
    type: AlternativeType
    id: str | None
    name: str
    rating: Rating | None
    phone: str | None
    url: str | None


class CheckPayee(Model):
    seen_count: int
    text: str


class HelpInfo(Model):
    hotline: str
    mrc_url: str


class CheckResult(Model):
    id: str
    created_at: datetime
    segment: Segment
    country: CountryRef | None
    risk: Risk
    extracted: Extracted
    facts: list[Fact]
    law: Law | None
    honest_price: HonestPrice | None
    flags: list[Flag]
    country_warning: CountryWarning | None
    alternatives: list[Alternative]
    payee: CheckPayee | None
    graph: Graph | None
    help: HelpInfo
    data_as_of: date
    disclaimer: str
