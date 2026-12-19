"""POST /trips and GET /trips/me (auth)."""

from fastapi import APIRouter

from app.api.deps import CallerDep, LangQuery, current_user_id
from app.db.session import DbDep
from app.models import Trip, TripCreate
from app.services import personal

router = APIRouter(tags=["trips"])


@router.post("/trips", response_model=Trip)
def create_trip(body: TripCreate, caller: CallerDep, db: DbDep, lang: LangQuery = "uz") -> Trip:
    user_id = current_user_id(caller, body.telegram_user_id, db, lang)
    return personal.create_trip(db, user_id, body)


@router.get("/trips/me", response_model=list[Trip])
def my_trips(caller: CallerDep, db: DbDep, telegram_user_id: int | None = None, lang: LangQuery = "uz") -> list[Trip]:
    return personal.my_trips(db, current_user_id(caller, telegram_user_id, db, lang))
