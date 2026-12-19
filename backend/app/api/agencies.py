"""GET /agencies (fuzzy search, Latin/Cyrillic, legal forms ignored) and GET /agencies/{id}."""

from typing import Annotated

from fastapi import APIRouter, Query

from app.api.deps import LangQuery
from app.db.models import Agency
from app.db.session import DbDep
from app.engine import fuzzy
from app.errors import ApiError
from app.models import AgencyDetail, AgencySearchItem, Revocation, Source

router = APIRouter(tags=["agencies"])


def agency_fields(a: Agency) -> dict:
    """Public fields only: never director keys, previous licences or e-mails."""
    return {
        "id": a.id,
        "name": a.name,
        "license_no": a.license_no,
        "status": a.status,
        "rating": a.rating,
        "address": a.address,
        "phone": a.phones[0] if a.phones else "",
        "countries": a.countries,
    }


@router.get("/agencies", response_model=list[AgencySearchItem])
def search_agencies(
    db: DbDep,
    q: str = "",
    limit: Annotated[int, Query(ge=1, le=100)] = 10,
    lang: LangQuery = "uz",
) -> list[AgencySearchItem]:
    agencies = {a.id: a for a in db.query(Agency).all()}
    if not q.strip():
        ranked = sorted(
            (a for a in agencies.values() if a.in_registry),
            key=lambda a: (-(a.rating_score if a.rating_score is not None else -999), a.name_norm),
        )
        return [AgencySearchItem(**agency_fields(a), match_score=1.0) for a in ranked[:limit]]
    hits = fuzzy.search(q, {a.id: a.name_norm for a in agencies.values()}, limit=limit)
    return [AgencySearchItem(**agency_fields(agencies[i]), match_score=score) for i, score in hits]


@router.get("/agencies/{agency_id}", response_model=AgencyDetail)
def get_agency(agency_id: str, db: DbDep, lang: LangQuery = "uz") -> AgencyDetail:
    a = db.get(Agency, agency_id)
    if a is None:
        raise ApiError("not_found", lang=lang)
    return AgencyDetail(
        **agency_fields(a),
        revocations=[
            Revocation(
                date=r.date,
                reason=r.reason_ru if lang == "ru" else r.reason_uz,
                source=Source(title=r.source_title, url=r.source_url),
            )
            for r in a.revocations
        ],
    )
