"""GET /graph/demo and GET /graph/{agency_id}. /graph/demo must always work, even with an empty DB."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.db.models import Agency
from app.db.session import DbDep
from app.engine.graph import build_graph, subgraph_for
from app.errors import ApiError
from app.fixtures import load
from app.models import Graph

router = APIRouter(tags=["graph"])


def demo_graph() -> Graph:
    # The graph match hunt found no real link between a live agency and a revoked one
    # (see backend/README.md), so the demo graph stays a labelled example: is_demo = true.
    return Graph.model_validate(load("graph_demo"))


@router.get("/graph/demo", response_model=Graph)
def get_demo_graph(lang: LangQuery = "uz") -> Graph:
    return demo_graph()


@router.get("/graph/{agency_id}", response_model=Graph)
def get_agency_graph(agency_id: str, db: DbDep, lang: LangQuery = "uz") -> Graph:
    if db.get(Agency, agency_id) is None:
        raise ApiError("not_found", lang=lang)
    return subgraph_for(build_graph(db), agency_id, lang)
