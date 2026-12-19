from datetime import date

from app.models.common import AgencyStatus, Model, Rating, Source


class AgencyBase(Model):
    id: str
    name: str
    license_no: str
    status: AgencyStatus
    rating: Rating | None
    address: str
    phone: str
    countries: list[str]


class AgencySearchItem(AgencyBase):
    match_score: float


class Revocation(Model):
    date: date
    reason: str
    source: Source


class AgencyDetail(AgencyBase):
    revocations: list[Revocation]
