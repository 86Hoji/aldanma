"""Link graph (NetworkX): agencies ↔ shared directors / phones / addresses, ads ↔ phones / cards.

Feature nodes are kept only when they connect two or more entities: a phone used by one agency
alone says nothing. Director nodes carry a neutral label, never a name.
"""

import hashlib
from collections.abc import Iterable

import networkx as nx
from sqlalchemy.orm import Session

from app.db.models import Ad, Agency
from app.engine.names import normalize_address
from app.engine.normalize import mask_card, mask_phone, text_fingerprint
from app.models import Graph, GraphEdge, GraphNode
from app.models.common import Lang

EDGE_FOR = {"director": "same_director", "phone": "same_phone", "address": "same_address", "card": "same_card"}
PREFIX = {"director": "dir", "phone": "ph", "address": "adr", "card": "cd"}

TEXT = {
    "director_label": {"uz": "Bir xil direktor", "ru": "Тот же директор"},
    "none": {"uz": "Boshqa agentliklar yoki e'lonlar bilan bog'lanish topilmadi.",
             "ru": "Связей с другими агентствами или объявлениями не найдено."},
    "revoked": {"uz": "{a} agentligining {what} litsenziyasi bekor qilingan \"{b}\" bilan bir xil — aniqlang.",
                "ru": "{what} агентства {a} совпадает с «{b}», у которого отозвана лицензия, — уточните."},
    "ads": {"uz": "{a} agentligining {what} boshqa e'lonlarda ham uchragan.",
            "ru": "{what} агентства {a} встречается и в других объявлениях."},
    "active": {"uz": "{a} agentligining {what} \"{b}\" agentligi bilan bir xil.",
               "ru": "{what} агентства {a} совпадает с агентством «{b}»."},
    "what": {
        "director": {"uz": "direktori", "ru": "Директор"},
        "phone": {"uz": "telefon raqami", "ru": "Телефон"},
        "address": {"uz": "manzili", "ru": "Адрес"},
        "card": {"uz": "karta raqami", "ru": "Номер карты"},
    },
}


def _fid(kind: str, value: str) -> str:
    return f"{PREFIX[kind]}_{hashlib.sha256(value.encode()).hexdigest()[:8]}"


def short_name(name: str) -> str:
    for junk in ('"', "“", "”", "’’", "«", "»"):
        name = name.replace(junk, "")
    for form in ("xususiy xususiy bandlik agentligi", "xususiy bandlik agentligi", "Xususiy bandlik agentligi",
                 "MChJ", "MCHJ", "МЧЖ", "XK", "QK", "ХК"):
        name = name.replace(form, "")
    return " ".join(name.split())


def _features(agency: Agency) -> Iterable[tuple[str, str, str]]:
    """(kind, key, label) for every identifying feature of an agency."""
    for d in agency.director_keys:
        yield "director", d, ""
    for p in agency.phones:
        yield "phone", p, mask_phone(p)
    if agency.address:
        yield "address", normalize_address(agency.address), agency.address


def build_graph(session: Session, extra_ads: list[Ad] | None = None) -> nx.Graph:
    g = nx.Graph()
    members: dict[str, set[str]] = {}
    labels: dict[str, tuple[str, str]] = {}

    def attach(entity: str, kind: str, key: str, label: str) -> None:
        fid = _fid(kind, key)
        members.setdefault(fid, set()).add(entity)
        labels[fid] = (kind, label)

    for a in session.query(Agency).all():
        g.add_node(a.id, type="agency", label=short_name(a.name), status=a.status)
        for kind, key, label in _features(a):
            attach(a.id, kind, key, label)

    # a base ad identical to the one being checked is the same ad: keep only the probe
    probes = {text_fingerprint(a.text) for a in extra_ads or [] if a.text}
    base = [a for a in session.query(Ad).all() if text_fingerprint(a.text) not in probes]
    for ad in base + list(extra_ads or []):
        g.add_node(ad.id, type="ad", label=ad.agency_name or ad.id, status=None)
        for p in ad.phones:
            attach(ad.id, "phone", p, mask_phone(p))
        for c in ad.cards:
            attach(ad.id, "card", c, mask_card(c))

    for fid, ents in members.items():
        if len(ents) < 2:
            continue
        kind, label = labels[fid]
        g.add_node(fid, type=kind, label=label, status=None)
        for e in ents:
            edge = "mentioned_in" if g.nodes[e]["type"] == "ad" else EDGE_FOR[kind]
            g.add_edge(e, fid, type=edge)
    return g


def subgraph_for(g: nx.Graph, root: str, lang: Lang = "uz", radius: int = 2) -> Graph:
    """Everything within `radius` hops of root (agency → shared feature → other entity)."""
    reach = nx.single_source_shortest_path_length(g, root, cutoff=radius) if root in g else {}
    sub = g.subgraph(reach)
    nodes = []
    for n, d in sub.nodes(data=True):
        label = TEXT["director_label"][lang] if d["type"] == "director" else d["label"]
        nodes.append(GraphNode(id=n, type=d["type"], label=label, status=d["status"]))
    edges = []
    for u, v, d in sub.edges(data=True):
        entity, feature = (u, v) if g.nodes[u]["type"] in ("agency", "ad") else (v, u)
        edges.append(GraphEdge(source=entity, target=feature, type=d["type"]))
    return Graph(is_demo=False, nodes=nodes, edges=edges, explanation=explain(g, root, lang))


def explain(g: nx.Graph, root: str, lang: Lang = "uz") -> str:
    """One sentence, most serious link first: revoked agency > complaint ads > other agency."""
    if root not in g:
        return TEXT["none"][lang]
    name = g.nodes[root]["label"]
    best: tuple[int, str, str] | None = None
    for fid in g.neighbors(root):
        kind = g.nodes[fid]["type"]
        for other in g.neighbors(fid):
            if other == root:
                continue
            o = g.nodes[other]
            rank, key = (0, "revoked") if o.get("status") == "revoked" else (1, "ads") if o["type"] == "ad" else (2, "active")
            if best is None or rank < best[0]:
                best = (rank, key, TEXT[key][lang].format(a=name, b=o["label"], what=TEXT["what"][kind][lang]))
    return best[2] if best else TEXT["none"][lang]
