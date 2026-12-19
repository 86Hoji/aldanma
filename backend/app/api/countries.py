"""GET /countries/{iso2}: Uzbek embassy / consulate contacts (MFA), rules and warnings."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.db.session import DbDep
from app.errors import ApiError
from app.models import CountryCard
from app.services.countries import country_card

router = APIRouter(tags=["countries"])


@router.get("/countries/{iso2}", response_model=CountryCard)
def get_country(iso2: str, db: DbDep, lang: LangQuery = "uz") -> CountryCard:
    card = country_card(db, iso2, lang)
    if card is None:
        raise ApiError("not_found", lang=lang)
    return card
