"""GET /countries/{iso2}. Fixture-backed (PL only) until the MFA consulates are parsed (step 2)."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.errors import ApiError
from app.fixtures import load
from app.models import CountryCard

router = APIRouter(tags=["countries"])


def find_country(iso2: str, lang: str = "uz") -> CountryCard:
    card = CountryCard.model_validate(load("country_PL"))
    if iso2.upper() == card.code:
        return card
    raise ApiError("not_found", lang=lang)  # type: ignore[arg-type]


@router.get("/countries/{iso2}", response_model=CountryCard)
def get_country(iso2: str, lang: LangQuery = "uz") -> CountryCard:
    return find_country(iso2, lang)
