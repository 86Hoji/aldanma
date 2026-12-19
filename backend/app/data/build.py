"""Builds data/clean/*.csv from data/raw/.

    uv run python -m app.data.build fetch   # download the live registry, Wayback copies, J-1 directory
    uv run python -m app.data.build         # parse data/raw → data/clean (agencies.csv, j1_sponsors.csv)

Hand-made files in data/clean/ (ratings.csv, revocations.csv, honest_prices.json,
country_warnings.json) are edited by hand, each row with its source.
"""

import csv
import hashlib
import sys
import time
from datetime import date
from pathlib import Path

from app.config import BACKEND_DIR
from app.data.parsers import consulates, j1, registry
from app.engine.names import normalize_name, normalize_person

RAW = BACKEND_DIR / "data" / "raw"
CLEAN = BACKEND_DIR / "data" / "clean"
REGISTRY_RAW = RAW / "registry"
WAYBACK_CDX = (
    "https://web.archive.org/cdx/search/cdx?url=gov.uz/{lang}/migration/activity_page/"
    "xususiy-bandlik-agentliklari{suffix}&output=txt&fl=timestamp,original,statuscode&filter=statuscode:200"
)


def director_key(name: str | None) -> str | None:
    """Stable pseudonymous id for a director. The name itself never leaves the build step."""
    if not name:
        return None
    return "dir_" + hashlib.sha256(("aldanma:" + normalize_person(name)).encode()).hexdigest()[:10]


def license_key(no: str | None) -> str | None:
    return no.lstrip("0") or "0" if no else None


# ---------- fetch ----------


def fetch() -> None:
    import httpx

    REGISTRY_RAW.mkdir(parents=True, exist_ok=True)
    (RAW / "j1").mkdir(parents=True, exist_ok=True)
    today = date.today().strftime("%Y%m%d")
    (REGISTRY_RAW / f"live_{today}.html").write_text(registry.fetch_live(), encoding="utf-8")
    (RAW / "j1" / "directory.html").write_text(j1.fetch(), encoding="utf-8")
    import json

    (RAW / "consulates").mkdir(parents=True, exist_ok=True)
    (RAW / "consulates" / "missions.json").write_text(json.dumps(consulates.fetch_raw(), ensure_ascii=False), encoding="utf-8")

    lines: set[str] = set()
    with httpx.Client(timeout=90, follow_redirects=True) as client:
        for lang in ("oz", "uz", "ru", "en"):
            for suffix in ("", "_"):
                r = client.get(WAYBACK_CDX.format(lang=lang, suffix=suffix))
                lines.update(line for line in r.text.splitlines() if line.strip())
        (REGISTRY_RAW / "wayback_list.txt").write_text("\n".join(sorted(lines)) + "\n")
        for line in sorted(lines):
            ts, url, _ = line.split()
            out = REGISTRY_RAW / f"wb_{ts}.html"
            if out.exists() and out.stat().st_size:
                continue
            out.write_bytes(client.get(f"https://web.archive.org/web/{ts}id_/{url}").content)
            time.sleep(1)
    print("fetched into", RAW)


# ---------- build ----------


def _snapshot_langs() -> dict[str, str]:
    """wayback timestamp → page language (oz/uz/ru/en), to prefer Uzbek Latin names."""
    langs: dict[str, str] = {}
    listing = REGISTRY_RAW / "wayback_list.txt"
    if listing.exists():
        for line in listing.read_text().splitlines():
            ts, url, *_ = line.split()
            langs[ts] = url.split("gov.uz/")[1].split("/")[0]
    return langs


def build_agencies() -> list[dict]:
    langs = _snapshot_langs()
    files = sorted(REGISTRY_RAW.glob("*.html"), key=lambda p: registry.snapshot_date(p.name))
    live_files = [f for f in files if f.name.startswith("live_")]
    if not live_files:
        raise SystemExit("no live registry in data/raw/registry — run `python -m app.data.build fetch`")
    live_file = live_files[-1]
    live_rows = registry.parse_registry_html(live_file.read_text(encoding="utf-8", errors="ignore"))
    live_keys = {license_key(r.license_no) for r in live_rows}
    as_of = registry.snapshot_date(live_file.name)

    seen: dict[str, dict] = {}
    for f in files:
        rows = registry.parse_registry_html(f.read_text(encoding="utf-8", errors="ignore"))
        if not rows:
            continue
        d = registry.snapshot_date(f.name)
        lang = "oz" if f.name.startswith("live_") else langs.get(f.stem.removeprefix("wb_"), "oz")
        for r in rows:
            key = license_key(r.license_no)
            if key is None:
                continue  # rows without licence no. are typos in translated copies
            e = seen.setdefault(
                key,
                {"first_seen": d, "last_seen": d, "phones": [], "emails": [], "directors": [], "name": None,
                 "name_date": None, "address": None, "license_no": r.license_no, "license_date": r.license_date},
            )
            e["first_seen"] = min(e["first_seen"], d)
            e["last_seen"] = max(e["last_seen"], d)
            for p in r.phones:
                if p not in e["phones"]:
                    e["phones"].append(p)
            for m in r.emails:
                if m not in e["emails"]:
                    e["emails"].append(m)
            # directors only from Uzbek Latin pages: ru/en copies transliterate names differently
            dk = director_key(r.director) if lang in ("oz", "uz") else None
            if dk and dk not in e["directors"]:
                e["directors"].append(dk)
            if lang in ("oz", "uz"):
                e.setdefault("names", set()).add(normalize_name(r.name))
            if lang in ("oz", "uz") and (e["name_date"] is None or d >= e["name_date"]):
                e["name"], e["name_date"], e["address"] = r.name, d, r.address
            if e["address"] is None:
                e["address"] = r.address
            if e["name"] is None:
                e["name"] = r.name
            if r.license_date:
                e["license_date"] = r.license_date

    seen = merge_relicensed(seen, live_keys)

    out = []
    for key, e in sorted(seen.items(), key=lambda kv: (kv[0] not in live_keys, kv[1]["name"].lower())):
        in_registry = key in live_keys
        out.append(
            {
                "id": f"ag_{key}",
                "name": e["name"],
                "license_no": e["license_no"],
                "license_date": e["license_date"].isoformat() if e["license_date"] else "",
                "previous_licenses": ";".join(e.get("previous", [])),
                "address": e["address"] or "",
                "phones": ";".join(e["phones"]),
                "emails": ";".join(e["emails"]),
                "director_keys": ";".join(e["directors"]),
                "in_registry": int(in_registry),
                "first_seen": e["first_seen"].isoformat(),
                "last_seen": (as_of if in_registry else e["last_seen"]).isoformat(),
                "source_url": registry.LIVE_URL,
                "updated_at": as_of.isoformat(),
            }
        )
    return out


def _same_company(a: dict, b: dict) -> bool:
    """Same normalised name, or the same e-mail + phone + address (renamed, re-licensed company).
    Sharing only a director or a phone is NOT treated as the same company: that is a graph link."""
    if a.get("names", set()) & b.get("names", set()):
        return True
    from app.engine.names import normalize_address

    same_email = bool(set(a["emails"]) & set(b["emails"]))
    same_phone = bool(set(a["phones"]) & set(b["phones"]))
    same_address = bool(a["address"] and b["address"] and normalize_address(a["address"]) == normalize_address(b["address"]))
    return same_email and same_phone and same_address


def merge_relicensed(seen: dict[str, dict], live_keys: set) -> dict[str, dict]:
    """One company can appear under several licence numbers (re-issued licence, sometimes after a
    rename). Such licences (see _same_company) are merged into one agency: the live
    licence if there is one, otherwise the most recent. Old numbers go to previous_licenses."""
    keys = list(seen)
    parent = {k: k for k in keys}

    def find(k: str) -> str:
        while parent[k] != k:
            parent[k] = parent[parent[k]]
            k = parent[k]
        return k

    for i, a in enumerate(keys):
        for b in keys[i + 1 :]:
            if _same_company(seen[a], seen[b]):
                parent[find(a)] = find(b)

    groups: dict[str, list[str]] = {}
    for k in keys:
        groups.setdefault(find(k), []).append(k)

    merged: dict[str, dict] = {}
    for members in groups.values():
        members.sort(key=lambda k: (k in live_keys, seen[k]["last_seen"]))
        head_key = members[-1]
        head = dict(seen[head_key])
        head["previous"] = [seen[k]["license_no"] for k in members[:-1]]
        for k in members[:-1]:
            old = seen[k]
            head["first_seen"] = min(head["first_seen"], old["first_seen"])
            for field in ("phones", "emails", "directors"):
                head[field] = head[field] + [x for x in old[field] if x not in head[field]]
        merged[head_key] = head
    return merged


def build_j1() -> list[dict]:
    html = (RAW / "j1" / "directory.html").read_text(encoding="utf-8", errors="ignore")
    today = date.today().isoformat()
    return [{**s, "source_url": j1.DIRECTORY_URL, "updated_at": today} for s in j1.parse_sponsors(html)]


def mission_kind(name: str) -> str:
    low = name.lower()
    if "doimiy" in low or "bmt" in low:
        return "other"  # permanent missions to the UN etc.: not for citizens' consular help
    if "konsulxona" in low or "konsullik" in low:
        return "consulate"
    return "embassy"


def build_consulates() -> list[dict]:
    import json

    path = RAW / "consulates" / "missions.json"
    raw = json.loads(path.read_text(encoding="utf-8"))
    when = date.fromtimestamp(path.stat().st_mtime).isoformat()
    return [
        {**row, "kind": mission_kind(row["name"]), "source_url": consulates.SOURCE_URL, "updated_at": when}
        for row in consulates.parse_raw(raw)
    ]


def write_csv(path: Path, rows: list[dict]) -> None:
    with path.open("w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=list(rows[0].keys()), lineterminator="\n")
        w.writeheader()
        w.writerows(rows)


def build() -> None:
    CLEAN.mkdir(parents=True, exist_ok=True)
    agencies = build_agencies()
    write_csv(CLEAN / "agencies.csv", agencies)
    sponsors = build_j1()
    write_csv(CLEAN / "j1_sponsors.csv", sponsors)
    missions = build_consulates()
    write_csv(CLEAN / "consulates.csv", missions)
    live = sum(a["in_registry"] for a in agencies)
    print(f"agencies.csv: {len(agencies)} licences ({live} in the live registry); j1_sponsors.csv: {len(sponsors)}; consulates.csv: {len(missions)}")


if __name__ == "__main__":
    fetch() if sys.argv[1:] == ["fetch"] else build()
