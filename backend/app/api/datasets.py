"""GET /datasets and GET /datasets/{name}?format=json|csv. Director names are never exported."""

import csv
import io
from typing import Any, Literal

from fastapi import APIRouter
from fastapi.responses import Response

from app.api.deps import LangQuery
from app.errors import ApiError
from app.fixtures import load
from app.models import DatasetInfo

router = APIRouter(tags=["open data"])


def _rows(name: str) -> list[dict[str, Any]]:
    if name == "agencies":
        return [{k: v for k, v in a.items() if k != "match_score"} for a in load("agencies_search")]
    return []  # filled from data/clean/ in step 2


def _to_csv(rows: list[dict[str, Any]]) -> str:
    if not rows:
        return ""
    buf = io.StringIO()
    writer = csv.DictWriter(buf, fieldnames=list(rows[0].keys()))
    writer.writeheader()
    for row in rows:
        writer.writerow({k: ";".join(v) if isinstance(v, list) else v for k, v in row.items()})
    return buf.getvalue()


@router.get("/datasets", response_model=list[DatasetInfo])
def list_datasets(lang: LangQuery = "uz") -> list[DatasetInfo]:
    return [DatasetInfo.model_validate(d) for d in load("datasets")]


@router.get(
    "/datasets/{name}",
    response_model=list[dict[str, Any]],
    responses={200: {"content": {"text/csv": {}}}},
)
def get_dataset(name: str, format: Literal["json", "csv"] = "json", lang: LangQuery = "uz"):
    if name not in {d["name"] for d in load("datasets")}:
        raise ApiError("not_found", lang=lang)
    rows = _rows(name)
    if format == "csv":
        return Response(
            _to_csv(rows),
            media_type="text/csv; charset=utf-8",
            headers={"Content-Disposition": f'attachment; filename="{name}.csv"'},
        )
    return rows
