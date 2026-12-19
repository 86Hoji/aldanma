"""GET /graph/demo and GET /graph/{agency_id}. /graph/demo must always work, even with an empty DB."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.errors import ApiError
from app.fixtures import load
from app.models import Graph

router = APIRouter(tags=["graph"])


def demo_graph() -> Graph:
    return Graph.model_validate(load("graph_demo"))


@router.get("/graph/demo", response_model=Graph)
def get_demo_graph(lang: LangQuery = "uz") -> Graph:
    return demo_graph()


@router.get("/graph/{agency_id}", response_model=Graph)
def get_agency_graph(agency_id: str, lang: LangQuery = "uz") -> Graph:
    graph = demo_graph()
    if any(n.id == agency_id and n.type == "agency" for n in graph.nodes):
        return graph
    raise ApiError("not_found", lang=lang)
