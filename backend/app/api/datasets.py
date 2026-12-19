"""GET /datasets and GET /datasets/{name}?format=json|csv. Director names are never exported."""

import csv
import io
from typing import Any, Literal

from fastapi import APIRouter
from fastapi.responses import Response
from sqlalchemy import func
from sqlalchemy.orm import Session

from app.api.agencies import agency_fields
from app.api.deps import LangQuery
from app.db.models import Agency, Consulate, HonestPrice, J1Sponsor, Rating, Revocation
from app.db.session import DbDep
from app.errors import ApiError
from app.models import DatasetInfo

router = APIRouter(tags=["open data"])

TITLES = {
    "agencies": {"uz": "Litsenziyalangan agentliklar", "ru": "Лицензированные агентства"},
    "revocations": {"uz": "Qaytarib olingan va to'xtatilgan litsenziyalar", "ru": "Отозванные и приостановленные лицензии"},
    "ratings": {"uz": "Agentliklar reytingi", "ru": "Рейтинг агентств"},
    "consulates": {"uz": "Elchixona va konsulliklar", "ru": "Посольства и консульства"},
    "honest_prices": {"uz": "Halol narxlar", "ru": "Честные цены"},
    "j1_sponsors": {"uz": "J-1 rasmiy homiylar (AQSH)", "ru": "Официальные спонсоры J-1 (США)"},
}


def _query(db: Session, name: str) -> list[dict[str, Any]]:
    if name == "agencies":
        rows = db.query(Agency).filter(Agency.in_registry.is_(True)).order_by(Agency.name_norm)
        return [
            {**agency_fields(a), "phones": a.phones, "license_date": a.license_date, "rating_score": a.rating_score,
             "source_url": a.source_url, "updated_at": a.updated_at}
            for a in rows
        ]
    if name == "revocations":
        return [
            {"agency_id": r.agency_id, "agency_name": r.agency_name, "kind": r.kind, "date": r.date, "until": r.until,
             "reason_uz": r.reason_uz, "reason_ru": r.reason_ru, "source_title": r.source_title,
             "source_url": r.source_url, "updated_at": r.updated_at}
            for r in db.query(Revocation).order_by(Revocation.date)
        ]
    if name == "ratings":
        return [
            {"rank": r.rank, "agency_name": r.agency_name, "agency_id": r.agency_id, "score": r.score,
             "category": r.category, "period": r.period, "source_url": r.source_url, "updated_at": r.updated_at}
            for r in db.query(Rating).order_by(Rating.rank)
        ]
    if name == "j1_sponsors":
        return [
            {"name": s.name, "category": s.category, "address": s.address, "state": s.state, "phone": s.phone,
             "website": s.website, "source_url": s.source_url, "updated_at": s.updated_at}
            for s in db.query(J1Sponsor).order_by(J1Sponsor.name_norm)
        ]
    if name == "honest_prices":
        return [
            {c.name: getattr(p, c.name) for c in HonestPrice.__table__.columns if c.name != "id"}
            for p in db.query(HonestPrice)
        ]
    if name == "consulates":
        return [
            {"country_code": c.country_code, "kind": c.kind, "name": c.name, "address": c.address, "phone": c.phone,
             "email": c.email, "url": c.url, "source_url": c.source_url, "updated_at": c.updated_at}
            for c in db.query(Consulate).filter(Consulate.kind != "other").order_by(Consulate.country_code,
                                                                                  Consulate.mission_id)
        ]
    return []


MODELS = {"agencies": Agency, "revocations": Revocation, "ratings": Rating, "j1_sponsors": J1Sponsor,
          "honest_prices": HonestPrice, "consulates": Consulate}


def _jsonable(v: Any) -> Any:
    return v.isoformat() if hasattr(v, "isoformat") else v


def _to_csv(rows: list[dict[str, Any]]) -> str:
    if not rows:
        return ""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    for row in rows:
        writer.writerow({k: ";".join(v) if isinstance(v, list) else _jsonable(v) for k, v in row.items()})
    return buf.getvalue()


@router.get("/datasets", response_model=list[DatasetInfo])
def list_datasets(db: DbDep, lang: LangQuery = "uz") -> list[DatasetInfo]:
    out = []
    for name, model in MODELS.items():
        rows = db.query(func.count()).select_from(model)
        if model is Agency:
            rows = rows.filter(Agency.in_registry.is_(True))
        if model is Consulate:
            rows = rows.filter(Consulate.kind != "other")
        updated = db.query(func.max(model.updated_at)).scalar()
        if updated is None:
            continue
        out.append(
            DatasetInfo(name=name, title=TITLES[name][lang], rows=rows.scalar() or 0, updated_at=updated,
                        formats=["json", "csv"], url=f"/api/v1/datasets/{name}")
        )
    return out


@router.get(
    "/datasets/{name}",
    response_model=list[dict[str, Any]],
    responses={200: {"content": {"text/csv": {}}}},
)
def get_dataset(db: DbDep, name: str, format: Literal["json", "csv"] = "json", lang: LangQuery = "uz"):
    if name not in TITLES:
        raise ApiError("not_found", lang=lang)
    rows = _query(db, name)
    if format == "csv":
        return Response(
            _to_csv(rows),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{name}.csv"'},
        )
    return [{k: _jsonable(v) for k, v in r.items()} for r in rows]
