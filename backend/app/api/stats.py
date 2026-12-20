"""GET /stats: real counts from the DB, never hardcoded."""

from fastapi import APIRouter
from sqlalchemy import func

from app.api.deps import LangQuery
from app.db.models import Agency, Check
from app.db.session import DbDep
from app.models import Stats
from app.services.data_as_of import data_as_of

router = APIRouter(tags=["open data"])


@router.get("/stats", response_model=Stats)
def get_stats(db: DbDep, lang: LangQuery = "uz") -> Stats:
    real = db.query(Check).filter(Check.source != "demo")
    return Stats(
        ads_serious_risk=real.filter(Check.risk_level == "red").count(),
        ads_unlicensed=sum(any(f["code"] == "not_in_registry" for f in c.result.get("flags", []))
                           for c in real.with_entities(Check.result)),
        ads_checked=db.query(func.count(Check.id)).filter(Check.source != "demo").scalar() or 0,
        ads_asking_money=db.query(func.count(Check.id))
        .filter(Check.source != "demo", Check.asks_money.is_(True)).scalar() or 0,
        agencies_in_registry=db.query(func.count(Agency.id)).filter(Agency.in_registry.is_(True)).scalar() or 0,
        revoked_licenses=db.query(func.count(Agency.id)).filter(Agency.status == "revoked").scalar() or 0,
        data_as_of=data_as_of(db),
    )
