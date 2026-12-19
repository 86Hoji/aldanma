from app.models.common import AgencyStatus, GraphEdgeType, GraphNodeType, Model


class GraphNode(Model):
    id: str
    type: GraphNodeType
    label: str
    status: AgencyStatus | None


class GraphEdge(Model):
    source: str
    target: str
    type: GraphEdgeType


class Graph(Model):
    is_demo: bool
    nodes: list[GraphNode]
    edges: list[GraphEdge]
    explanation: str
