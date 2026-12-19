"""GET /agencies (fuzzy search) and GET /agencies/{id}. Fixture-backed until the registry is parsed (step 2)."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import LangQuery
from app.errors import ApiError
from app.fixtures import load
from app.models import AgencyDetail, AgencySearchItem

router = APIRouter(tags=["agencies"])


def _agencies() -> list[AgencySearchItem]:
    return [AgencySearchItem.model_validate(a) for a in load("agencies_search")]


@router.get("/agencies", response_model=list[AgencySearchItem])
def search_agencies(
    q: str = "",
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    lang: LangQuery = "uz",
) -> list[AgencySearchItem]:
    return _agencies()[:limit]


@router.get("/agencies/{agency_id}", response_model=AgencyDetail)
def get_agency(agency_id: str, lang: LangQuery = "uz") -> AgencyDetail:
    for a in _agencies():
        if a.id == agency_id:
            return AgencyDetail(**a.model_dump(exclude={"match_score"}), revocations=[])
    raise ApiError("not_found", lang=lang)
