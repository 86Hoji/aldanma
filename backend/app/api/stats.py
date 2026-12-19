"""GET /stats. Real DB counts from step 2; fixture until then."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.fixtures import load
from app.models import Stats

router = APIRouter(tags=["open data"])


@router.get("/stats", response_model=Stats)
def get_stats(lang: LangQuery = "uz") -> Stats:
    return Stats.model_validate(load("stats"))
