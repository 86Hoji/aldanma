"""POST /trips and GET /trips/me (auth). In-memory until the DB (step 4)."""

import secrets

from fastapi import APIRouter

from app.api.deps import CallerDep, LangQuery
from app.models import Trip, TripCreate
from app.store import store

router = APIRouter(tags=["trips"])


@router.post("/trips", response_model=Trip)
def create_trip(body: TripCreate, caller: CallerDep, lang: LangQuery = "uz") -> Trip:
    user_id = caller.user_id(body.telegram_user_id, lang)
    trip = Trip(
        id=f"trp_{secrets.token_hex(3)}",
        country_code=body.country_code.upper(),
        segment=body.segment,
        check_id=body.check_id,
        visa_expires_on=body.visa_expires_on,
        contract_ends_on=body.contract_ends_on,
        status="planned",
    )
    store.trips.setdefault(user_id, []).append(trip)
    return trip


@router.get("/trips/me", response_model=list[Trip])
def my_trips(caller: CallerDep, telegram_user_id: int | None = None, lang: LangQuery = "uz") -> list[Trip]:
    return store.trips.get(caller.user_id(telegram_user_id, lang), [])
