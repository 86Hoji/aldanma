"""Graph match hunt: every shared director / phone / address / card between agencies and ads.

    uv run python -m app.data.hunt

Run after `python -m app.db.seed` (and again once Suraye's ads are loaded into the ads table).
Licences of one company (re-issued or renamed with the same contacts) are already merged by the
build step, so what is left are links between different companies.
"""

from sqlalchemy.orm import Session

from app.db.models import Rating
from app.db.session import get_engine
from app.engine.graph import build_graph


def hunt() -> list[dict]:
    with Session(get_engine()) as s:
        g = build_graph(s)
        unrated = s.query(Rating).filter(Rating.agency_id.is_(None)).count()
    links = []
    for fid, d in g.nodes(data=True):
        if d["type"] in ("agency", "ad"):
            continue
        ents = [(e, g.nodes[e]) for e in g.neighbors(fid)]
        links.append(
            {
                "feature": d["type"],
                "value": d["label"] if d["type"] != "director" else "(director)",
                "entities": [f"{e} {n['label']} [{n['status'] or n['type']}]" for e, n in ents],
                "touches_revoked": any(n.get("status") == "revoked" for _, n in ents),
                "touches_ad": any(n["type"] == "ad" for _, n in ents),
            }
        )
    links.sort(key=lambda x: (not x["touches_revoked"], not x["touches_ad"]))
    print(f"{len(links)} shared features; ratings without an agency match: {unrated}")
    for link in links:
        mark = "REVOKED " if link["touches_revoked"] else "AD " if link["touches_ad"] else ""
        print(f"- {mark}{link['feature']}: {link['value']}\n    " + "\n    ".join(link["entities"]))
    return links


if __name__ == "__main__":
    hunt()
