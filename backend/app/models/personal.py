"""Trips, family shield and help: endpoints that need auth.

The bot calls them with X-Internal-Token and passes telegram_user_id in the body
(or as a query parameter on GET). Mini App requests leave telegram_user_id out:
it comes from the validated initData.
"""

from datetime import date, datetime

from app.models.common import Model, Segment, TripStatus
from app.models.country import CountryCard


class InternalUser(Model):
    telegram_user_id: int | None = None


class TripCreate(InternalUser):
    country_code: str
    segment: Segment
    check_id: str | None = None
    visa_expires_on: date
    contract_ends_on: date


class Trip(Model):
    id: str
    country_code: str
    segment: Segment
    check_id: str | None
    visa_expires_on: date
    contract_ends_on: date
    status: TripStatus


class FamilyInvite(Model):
    deep_link: str
    expires_at: datetime


class FamilyMember(Model):
    id: str
    first_name: str
    linked_at: datetime


class FamilyMe(Model):
    members: list[FamilyMember]


class FamilyShareRequest(InternalUser):
    check_id: str


class FamilyShareResult(Model):
    sent_to: int


class HelpRequest(InternalUser):
    country_code: str
    lat: float | None = None
    lon: float | None = None
    message: str | None = None


class HelpResult(Model):
    notified: int
    country: CountryCard
    steps: list[str]
