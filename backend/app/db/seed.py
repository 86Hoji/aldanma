"""Rebuilds the database from data/clean/.

    uv run python -m app.db.seed

Drops and recreates the dataset tables (agencies, revocations, ratings, j1_sponsors,
honest_prices, country_warnings). The ads and checks tables are kept.
"""

import csv
import json
from datetime import date
from pathlib import Path

from sqlalchemy import Engine
from sqlalchemy.orm import Session

from app.config import BACKEND_DIR
from app.db.models import Ad, Agency, Base, Consulate, CountryWarning, HonestPrice, J1Sponsor, Rating, Revocation
from app.db.session import get_engine
from app.engine.fuzzy import best_match
from app.engine.names import normalize_name

CLEAN = BACKEND_DIR / "data" / "clean"
DATASET_TABLES = [Revocation, Rating, Agency, J1Sponsor, HonestPrice, CountryWarning, Consulate]


def rating_category(score: int) -> str:
    """Official bands (Nizom, 18-band): 90–100 namunali, 70–89 yaxshi, 50–69 qoniqarli, ≤49 qoniqarsiz."""
    if score >= 90:
        return "namunali"
    if score >= 70:
        return "yaxshi"
    if score >= 50:
        return "qoniqarli"
    return "qoniqarsiz"


def _d(value: str) -> date | None:
    return date.fromisoformat(value) if value else None


def _rows(name: str) -> list[dict]:
    with (CLEAN / name).open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def _json(name: str) -> list[dict]:
    return json.loads((CLEAN / name).read_text(encoding="utf-8"))


def seed(engine: Engine | None = None, today: date | None = None, clean_dir: Path | None = None) -> dict[str, int]:
    global CLEAN
    if clean_dir:
        CLEAN = clean_dir
    engine = engine or get_engine()
    today = today or date.today()
    Base.metadata.drop_all(engine, tables=[t.__table__ for t in DATASET_TABLES])
    Base.metadata.create_all(engine)

    with Session(engine) as s:
        agencies: dict[str, Agency] = {}
        for r in _rows("agencies.csv"):
            in_registry = r["in_registry"] == "1"
            a = Agency(
                id=r["id"],
                name=r["name"],
                name_norm=normalize_name(r["name"]),
                license_no=r["license_no"],
                license_date=_d(r["license_date"]),
                previous_licenses=[x for x in r["previous_licenses"].split(";") if x],
                address=r["address"],
                phones=[p for p in r["phones"].split(";") if p],
                emails=[e for e in r["emails"].split(";") if e],
                director_keys=[k for k in r["director_keys"].split(";") if k],
                countries=[],
                in_registry=in_registry,
                # left the registry: "revoked" only once a revocation is on record, else "not_found"
                status="active" if in_registry else "not_found",
                rating=None,
                rating_score=None,
                first_seen=_d(r["first_seen"]),
                last_seen=_d(r["last_seen"]),
                source_url=r["source_url"],
                updated_at=_d(r["updated_at"]),
            )
            agencies[a.id] = a
            s.add(a)

        by_license = {a.license_no.lstrip("0"): a for a in agencies.values()}
        all_names = {a.id: a.name_norm for a in agencies.values()}
        registry_names = {a.id: a.name_norm for a in agencies.values() if a.in_registry}

        for r in _rows("revocations.csv"):
            agency = by_license.get(r["license_no"].lstrip("0")) if r["license_no"] else None
            if agency is None:
                hit = best_match(r["agency_name"], all_names)
                agency = agencies[hit[0]] if hit else None
            rev = Revocation(
                agency_id=agency.id if agency else None,
                agency_name=r["agency_name"],
                kind=r["kind"],
                date=_d(r["date"]),
                until=_d(r["until"]),
                reason_uz=r["reason_uz"],
                reason_ru=r["reason_ru"],
                source_title=r["source_title"],
                source_url=r["source_url"],
                updated_at=_d(r["updated_at"]),
            )
            s.add(rev)
            if agency and not agency.in_registry and rev.kind in ("terminated", "revoked"):
                agency.status = "revoked"
            if agency and rev.kind == "suspended" and agency.in_registry and rev.date <= today <= (rev.until or today):
                agency.status = "suspended"

        for r in _rows("ratings.csv"):
            hit = best_match(r["agency_name"], registry_names)
            score = int(r["score"])
            category = rating_category(score)
            s.add(
                Rating(
                    agency_id=hit[0] if hit else None,
                    agency_name=r["agency_name"],
                    match_score=hit[1] if hit else None,
                    rank=int(r["rank"]),
                    score=score,
                    category=category,
                    period=r["period"],
                    source_title=r["source_title"],
                    source_url=r["source_url"],
                    updated_at=_d(r["updated_at"]),
                )
            )
            if hit:
                agencies[hit[0]].rating, agencies[hit[0]].rating_score = category, score

        for r in _rows("j1_sponsors.csv"):
            s.add(J1Sponsor(name_norm=normalize_name(r["name"]), **{k: v for k, v in r.items() if k != "updated_at"},
                            updated_at=_d(r["updated_at"])))
        for r in _json("honest_prices.json"):
            s.add(HonestPrice(**{**r, "updated_at": _d(r["updated_at"])}))
        for r in _rows("consulates.csv"):
            s.add(Consulate(**{**r, "mission_id": int(r["mission_id"]), "updated_at": _d(r["updated_at"])}))
        if (CLEAN / "ads.json").exists():  # complaint ads (Suraye's set): reloaded on every seed
            ad_rows = _json("ads.json")
            s.query(Ad).filter(Ad.is_complaint.is_(True) | Ad.id.in_([r["id"] for r in ad_rows])).delete(
                synchronize_session=False
            )
            for r in ad_rows:
                s.add(Ad(**{**r, "is_complaint": r.get("is_complaint", True), "updated_at": _d(r["updated_at"])}))
        for r in _json("country_warnings.json"):
            s.add(CountryWarning(**{**r, "updated_at": _d(r["updated_at"])}))
        s.commit()

        counts = {t.__tablename__: s.query(t).count() for t in DATASET_TABLES}
    return counts


if __name__ == "__main__":
    print(seed())
