"""Build contracts/fixtures/evidence.json: what the check engine says about the ads we collected.

    cd backend && uv run python ../scripts/build_evidence.py [--llm-cache ../.evidence-llm-cache.json]
    # or any Python that has the backend's dependencies:  python scripts/build_evidence.py

Every number in the output is computed here, from backend/data/clean/ and the backend's own pipeline
(app.engine.extract + app.services.check.build_result, the same code POST /check runs). Nothing is typed in.

Extraction path
- LLM_API_KEY set (backend/.env or the environment): every ad is read by the LLM *and* by the regex
  fallback. Verdicts shown are the LLM ones; the file also says how often the two paths agree.
  An ad whose LLM call fails falls back to regex, exactly as POST /check does, and is counted as such.
- No key: only the regex fallback runs, and the file says so (extraction.path = "regex").
The key is read only to know whether it is set. It is never printed, logged or written.

Privacy (the output is shown on the public landing)
- phones: only the last 2 digits (+998 •• ••• •• 11); cards: first 4 + last 4 (8600 •••• •••• 4417);
- agencies in the licence registry and the state Migration Agency are named; any other agency name is
  masked (EURO_G•••••), in text, in channel handles that carry it, and its ads get no source link;
- other @handles and links in ad text are masked.
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import json
import math
import os
import re
import subprocess
import sys
import tempfile
from collections import Counter, defaultdict
from concurrent.futures import ThreadPoolExecutor
from datetime import date
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
BACKEND = REPO / "backend"
CLEAN = BACKEND / "data" / "clean"
OUT = REPO / "contracts" / "fixtures" / "evidence.json"
DATASETS_OUT = REPO / "contracts" / "fixtures" / "datasets.json"

# A throwaway SQLite, seeded from data/clean: the real DB (and its check cache) is never touched.
_tmp = tempfile.TemporaryDirectory(ignore_cleanup_errors=True)
os.environ["DATABASE_URL"] = f"sqlite:///{Path(_tmp.name) / 'evidence.db'}"
sys.path.insert(0, str(BACKEND))

from app.api.datasets import list_datasets  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.db.models import Agency, Base, CountryWarning, J1Sponsor, Rating, Revocation  # noqa: E402
from app.db.seed import seed  # noqa: E402
from app.db.session import get_engine, get_sessionmaker  # noqa: E402
from app.engine import rules  # noqa: E402
from app.engine.extract import CARD_RE, PHONE_RE, Extraction, extract_llm, extract_regex  # noqa: E402
from app.engine.fuzzy import best_match  # noqa: E402
from app.engine.llm import LLMError  # noqa: E402
from app.engine.names import normalize_name  # noqa: E402
from app.engine.normalize import digits, normalize_phone  # noqa: E402
from app.models.common import Source  # noqa: E402
from app.services.check import build_result  # noqa: E402
from app.services.data_as_of import data_as_of  # noqa: E402
from app.services.payee import seen_count  # noqa: E402

LEVELS = ["red", "high", "medium", "green", "unknown"]
WEIGHT_ORDER = {"red": 0, "high": 1, "medium": 2, "warning": 3}
STATE_CHANNELS = {"@migratsiyaagentligi"}  # the Migration Agency's official channel
DOT = "•"

# The hero case: a real ad. The script checks that it still is what the landing says it is.
HERO_AD = "ad_migratsiya_uzbekistan_8667"
# The ad beside the law sheet: another real ad, payment upfront to an agency outside the registry.
LAW_AD = "ad_migratsiya_uzbekistan_8622"
LAW_FRAGMENT = r"Firma bilan shartnomaga 500 ming so.?m oldindan to.?lov bor"
HERO_FRAGMENTS = {
    # note key → pattern found in the (masked) ad text
    "no_prepayment_claim": r"Firmaga oldindan to.lov yo.q",
    "payment_upfront": r"faqat boshida pasport va shartnoma uchun to.?lov",
}
# commit whose message lists the false positives the 130 ads exposed
FP_COMMIT = "65134d7"
FP_KEYS = {
    "state_program": "state Migration Agency programs",
    "foreign_employer": "foreign employers hiring directly",
    "self_match": "no longer counts as 'seen in another ad'",
}
SAMPLES = 8
EXCERPT = 200


# ---------- masking ----------


def mask_phone(p: str) -> str:
    d = digits(normalize_phone(p))
    return f"+998 {DOT * 2} {DOT * 3} {DOT * 2} {d[-2:]}" if d.startswith("998") else f"+{DOT * 4} {d[-2:]}"


def mask_card(c: str) -> str:
    d = digits(c)
    return f"{d[:4]} {DOT * 4} {DOT * 4} {d[-4:]}"


def mask_name(name: str) -> str:
    keep = math.ceil(len(name) / 2)
    return name[:keep] + "".join(DOT if ch.strip() else ch for ch in name[keep:])


def name_pattern(name: str) -> re.Pattern[str]:
    """'EURO_GLOBAL' also finds 'EURO GLOBAL', 'EVRO_GLOBAL', '@euro_global_uz'; 'ImirJobs' finds 'Imir Jobs'."""
    parts = [p for p in re.split(r"[\s_\-]+|(?<=[a-z])(?=[A-Z])", name) if p]
    alt = [re.sub(r"(?i)u", "[uv]", re.escape(p)) if i == 0 else re.escape(p) for i, p in enumerate(parts)]
    return re.compile(r"[\s_\-]?".join(alt), re.I)


class Masker:
    def __init__(self, hidden_names: list[str], shown_handles: set[str]):
        self.patterns = [(name_pattern(n), n) for n in hidden_names]
        self.shown_handles = {h.lower() for h in shown_handles}

    def handle(self, h: str) -> str:
        if h.lower() in self.shown_handles and DOT not in h:
            return h
        return "@" + mask_name(h[1:])

    def text(self, text: str) -> str:
        t = re.sub(r"https?://\S+|t\.me/\S+", "[link]", text)
        t = CARD_RE.sub(lambda m: mask_card(m.group()), t)
        t = PHONE_RE.sub(lambda m: mask_phone(m.group()) if len(digits(m.group())) >= 9 else m.group(), t)
        # names first: a handle glued to the name ("@x_uzEURO GLOBAL") must not leave the name half visible
        for pat, _ in self.patterns:
            t = pat.sub(lambda m: mask_name(m.group()), t)
        t = re.sub(r"@[A-Za-z0-9_" + DOT + r"]{3,}", lambda m: self.handle(m.group()), t)
        return t


def u16(text: str, i: int) -> int:
    """Python counts code points, JavaScript counts UTF-16 units: offsets for the web are UTF-16."""
    return len(text[:i].encode("utf-16-le")) // 2


def excerpt(text: str, limit: int = EXCERPT) -> str:
    t = re.sub(r"\s+", " ", text).strip()
    t = re.sub(r"\s*Axborot kanallarimizni kuzatib boring.*$", "", t)  # channel footer
    if len(t) <= limit:
        return t
    words = t[:limit].split(" ")[:-1]
    while words and (DOT in words[-1] or words[-1].startswith("+")):  # never end inside a masked number
        words.pop()
    return " ".join(words).rstrip(" ,.;:—-|") + "…"


# ---------- helpers ----------


def rows(name: str) -> list[dict]:
    with (CLEAN / name).open(encoding="utf-8") as f:
        return list(csv.DictReader(f))


def share(n: int, d: int) -> float:
    return round(n / d, 4) if d else 0.0


def flag_codes(result) -> list[str]:
    return [f.code for f in result.flags]


def commit_message(rev: str) -> str | None:
    try:
        return subprocess.run(["git", "show", "-s", "--format=%B", rev], cwd=REPO, capture_output=True,
                              text=True, encoding="utf-8", check=True).stdout
    except (OSError, subprocess.CalledProcessError):
        return None


def rule_sources() -> list[dict]:
    """Every rule of app.engine.rules: code, weights, source. Sources that depend on the ad are read with a
    probe context built from the seeded data (the first country warning, the first rating row)."""
    with get_sessionmaker()() as db:
        w = db.query(CountryWarning).first()
        r = db.query(Rating).first()
        probe = rules.Context(
            ex=extract_regex("probe"), segment="labor_agency",
            warning=("", Source(title=w.source_title, url=w.source_url)) if w else None,
            rating_source=Source(title=r.source_title, url=r.source_url) if r else None,
        )
    out: dict[str, dict] = {}
    for rule in rules.RULES:
        entry = out.setdefault(rule.code, {"code": rule.code, "weights": [], "source": None})
        if rule.weight not in entry["weights"]:
            entry["weights"].append(rule.weight)
        src = rule.source(probe)
        if src and entry["source"] is None:
            entry["source"] = {"title": src.title, "url": src.url}
    return list(out.values())


# ---------- main ----------


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    parser.add_argument("--llm-cache", help="JSON file to reuse LLM readings between runs (keep it out of git)")
    args = parser.parse_args()
    settings = get_settings()
    use_llm = bool(settings.llm_api_key)  # the key itself is never printed
    Base.metadata.create_all(get_engine())
    seed()

    ads = json.loads((CLEAN / "ads.json").read_text(encoding="utf-8"))
    agencies = rows("agencies.csv")
    registry = {a["id"]: normalize_name(a["name"]) for a in agencies if a["in_registry"] == "1"}
    every = {a["id"]: normalize_name(a["name"]) for a in agencies}
    by_id = {a["id"]: a for a in agencies}

    # ---- agencies named in the ads (labelled at collection), matched the way the engine matches ----
    def agency_status(name: str | None) -> str | None:
        if not name:
            return None
        if rules.claims_state(name):
            return "state"
        if best_match(name, registry):
            return "registry"
        hit = best_match(name, every)
        return "left_registry" if hit and by_id[hit[0]]["in_registry"] != "1" else "not_found"

    status = {n: agency_status(n) for n in {a["agency_name"] for a in ads if a["agency_name"]}}
    hidden = sorted(n for n, s in status.items() if s in ("not_found", "left_registry"))

    def display(name: str | None) -> dict | None:
        if not name:
            return None
        s = status[name]
        return {"name": name if s in ("registry", "state") else mask_name(name), "status": s,
                "masked": s not in ("registry", "state")}

    # channels: kind from the agencies their ads name; a channel named after a hidden agency is masked too
    ch_names: dict[str, Counter] = defaultdict(Counter)
    for a in ads:
        ch_names[a["channel"]][a["agency_name"]] += 1

    def channel_kind(ch: str) -> str:
        if ch in STATE_CHANNELS:
            return "state"
        kinds = {status[n] for n in ch_names[ch] if n}
        if kinds == {"registry"}:
            return "licensed"
        if kinds and kinds <= {"not_found", "left_registry"}:
            return "unlicensed"
        return "mixed"

    hidden_channels = {ch for ch in ch_names if any(name_pattern(n).search(ch) for n in hidden)}
    shown_handles = {ch for ch in ch_names if ch not in hidden_channels}
    masker = Masker(hidden, shown_handles)

    def channel_label(ch: str) -> str:
        return masker.handle(ch) if ch in hidden_channels else ch

    def hides(ad: dict) -> bool:
        return ad["channel"] in hidden_channels or (ad["agency_name"] in hidden)

    # ---- run the pipeline ----
    print(f"{len(ads)} ads, extraction: {'LLM + regex' if use_llm else 'regex fallback only (no LLM_API_KEY)'}",
          flush=True)

    # optional cache of LLM readings (--llm-cache FILE): re-runs after a masking or layout change cost nothing.
    # Keyed by ad id + text hash + model, so an edited ad or another model is read again.
    cache_path = Path(args.llm_cache) if args.llm_cache else None
    cache: dict[str, dict] = {}
    if cache_path and cache_path.exists():
        cache = json.loads(cache_path.read_text(encoding="utf-8"))

    def cache_key(ad: dict) -> str:
        return hashlib.sha256(f"{settings.llm_model}|{ad['text']}".encode()).hexdigest()

    def read_llm(ad: dict) -> Extraction | None:
        hit = cache.get(ad["id"])
        if hit and hit.get("key") == cache_key(ad):
            return Extraction.model_validate(hit["data"])
        try:
            return extract_llm(ad["text"], [])
        except LLMError:
            return None

    llm_ex: list[Extraction | None] = [None] * len(ads)
    if use_llm:
        with ThreadPoolExecutor(max_workers=6) as pool:
            for i, ex in enumerate(pool.map(read_llm, ads)):
                llm_ex[i] = ex
                print(f"  llm {i + 1:3}/{len(ads)} {'ok' if ex else 'failed → regex'}", flush=True)
        if cache_path:
            for ad, ex in zip(ads, llm_ex):
                if ex:
                    cache[ad["id"]] = {"key": cache_key(ad), "data": ex.model_dump(mode="json")}
            cache_path.write_text(json.dumps(cache, ensure_ascii=False), encoding="utf-8")

    results, regex_results, extractions = [], [], []
    with get_sessionmaker()() as db:
        as_of = data_as_of(db)
        for i, ad in enumerate(ads):
            rx = extract_regex(ad["text"])
            r_regex = build_result(db, rx, "uz", f"ev_{i}_regex")
            ex = llm_ex[i] or rx
            r = build_result(db, ex, "uz", f"ev_{i}") if llm_ex[i] else r_regex
            results.append(r)
            regex_results.append(r_regex)
            extractions.append(ex)
        revs = db.query(Revocation).all()
        sources = {
            "registry_agencies": db.query(Agency).filter(Agency.in_registry.is_(True)).count(),
            "registry_ever": db.query(Agency).count(),
            "revocation_records": len(revs),
            "revocation_agencies": len({r.agency_name for r in revs}),
            "revocations_terminated": sum(r.kind in ("terminated", "revoked") for r in revs),
            "revocations_suspended": sum(r.kind == "suspended" for r in revs),
            "agencies_revoked_status": db.query(Agency).filter(Agency.status == "revoked").count(),
            "j1_sponsors": db.query(J1Sponsor).count(),
            "ratings": db.query(Rating).count(),
            "country_warnings": db.query(CountryWarning).count(),
        }
        datasets = [d.model_dump(mode="json") for d in list_datasets(db, "uz")]
        hero_seen = None
        hero = next((a for a in ads if a["id"] == HERO_AD), None)
        if hero:
            hero_seen = seen_count(db, hero["cards"], hero["phones"], text=hero["text"])

    n = len(ads)
    llm_ok = sum(1 for e in extractions if e.source == "llm")
    path = "llm" if llm_ok else "regex"

    # ---- totals ----
    dates = sorted(a["updated_at"] for a in ads)
    named = [a["agency_name"] for a in ads if a["agency_name"]]
    distinct = sorted(set(named))
    totals = {
        "ads_checked": n,
        "channels": len(ch_names),
        "date_from": dates[0],
        "date_to": dates[-1],
        "agencies_named": len(distinct),
        "agencies_in_registry": sum(status[x] == "registry" for x in distinct),
        "agencies_state": sum(status[x] == "state" for x in distinct),
        "agencies_not_found": sum(status[x] in ("not_found", "left_registry") for x in distinct),
        "ads_without_agency": n - len(named),
        "ads_naming_registry_agency": sum(status[x] == "registry" for x in named),
        "ads_naming_unlisted_agency": sum(status[x] in ("not_found", "left_registry") for x in named),
        "ads_naming_state": sum(status[x] == "state" for x in named),
        # contract (GET /stats): "checks whose agency is not in the registry or that name no agency";
        # a state Migration Agency program needs no private-agency licence, so it is not counted
        "ads_unlicensed": sum(status[x] in ("not_found", "left_registry") for x in named) + (n - len(named)),
        "ads_with_phone": sum(bool(a["phones"]) for a in ads),
        "ads_with_card": sum(bool(a["cards"]) for a in ads),
    }

    # ---- verdicts and flags ----
    levels = Counter(r.risk.level for r in results)
    verdicts = {lv: levels.get(lv, 0) for lv in LEVELS}
    fc = Counter((f.code, f.weight) for r in results for f in r.flags)
    flags = [{"code": c, "weight": w, "count": k}
             for (c, w), k in sorted(fc.items(), key=lambda x: (-x[1], WEIGHT_ORDER[x[0][1]], x[0][0]))]

    # ---- channels ----
    channels = []
    for ch, cnt in ch_names.items():
        idx = [i for i, a in enumerate(ads) if a["channel"] == ch]
        lv = Counter(results[i].risk.level for i in idx)
        channels.append({
            "channel": channel_label(ch),
            "masked": ch in hidden_channels,
            "kind": channel_kind(ch),
            "ads": len(idx),
            **{lvl: lv.get(lvl, 0) for lvl in LEVELS},
            "red_high_share": share(lv.get("red", 0) + lv.get("high", 0), len(idx)),
        })
    channels.sort(key=lambda c: -c["ads"])

    # ---- identifiers shared by 2+ ads (the same data the cross-check uses: phones/cards of base ads) ----
    shared = []
    for kind in ("phone", "card"):
        occ: dict[str, list[int]] = defaultdict(list)
        for i, a in enumerate(ads):
            for v in set(a[kind + "s"]):
                occ[v].append(i)
        for v, idx in occ.items():
            if len(idx) < 2:
                continue
            names = Counter(ads[i]["agency_name"] for i in idx if ads[i]["agency_name"])
            top = names.most_common(1)[0][0] if names else None
            shared.append({
                "kind": kind,
                "masked": mask_phone(v) if kind == "phone" else mask_card(v),
                "ads": len(idx),
                "channels": sorted({channel_label(ads[i]["channel"]) for i in idx}),
                "agency": display(top),
                "agencies": len(names),
                "levels": {lv: c for lv, c in Counter(results[i].risk.level for i in idx).items()},
            })
    shared.sort(key=lambda s: (-s["ads"], s["masked"]))

    # ---- samples ----
    def sample(i: int) -> dict:
        a, r = ads[i], results[i]
        return {
            "id": a["id"],
            "excerpt": excerpt(masker.text(a["text"])),
            "channel": channel_label(a["channel"]),
            "date": a["updated_at"],
            "verdict": r.risk.level,
            "flags": [{"code": f.code, "weight": f.weight} for f in r.flags],
            "agency": display(a["agency_name"]),
            "source_url": None if hides(a) else a["source_url"],
        }

    sev = {lv: k for k, lv in enumerate(LEVELS)}
    order = sorted((i for i, a in enumerate(ads) if a["id"] != HERO_AD),
                   key=lambda i: (sev[results[i].risk.level], -len(results[i].flags), ads[i]["id"]))
    picked: list[int] = []
    for ch in ch_names:  # one typical ad per channel: its most common verdict, the most flags within it
        idx = [i for i in order if ads[i]["channel"] == ch]
        if idx:
            modal = Counter(results[i].risk.level for i in idx).most_common(1)[0][0]
            picked.append(next(i for i in idx if results[i].risk.level == modal))
    for lv in LEVELS:  # then make sure every verdict level present in the data is shown
        if lv not in {results[j].risk.level for j in picked}:
            hit = next((i for i in order if results[i].risk.level == lv and i not in picked), None)
            if hit is not None:
                picked.append(hit)
    while len(picked) < SAMPLES:  # fill with the verdict levels and channels shown least so far
        per_level = Counter(results[j].risk.level for j in picked)
        per_channel = Counter(ads[j]["channel"] for j in picked)
        rest = [i for i in order if i not in picked]
        if not rest:
            break
        picked.append(min(rest, key=lambda i: (per_level[results[i].risk.level], per_channel[ads[i]["channel"]],
                                               order.index(i))))
    picked = picked[:SAMPLES]
    samples = [sample(i) for i in sorted(picked, key=lambda i: (sev[results[i].risk.level], ads[i]["id"]))]

    # ---- hero: the real ad behind the landing animation ----
    hero_out = None
    if hero:
        hi = ads.index(hero)
        name = hero["agency_name"]
        phone = hero["phones"][0] if hero["phones"] else None
        assert status.get(name) in ("not_found", "left_registry"), f"{HERO_AD}: agency is in the registry now"
        assert hero_seen and hero_seen > 0, f"{HERO_AD}: phone is no longer seen in other ads"
        text = re.sub(r"\s*Axborot kanallarimizni kuzatib boring.*$", "", masker.text(hero["text"])).strip()
        notes = []

        def span(pattern: str) -> tuple[int, int] | None:
            m = re.search(pattern, text, re.I)
            return (u16(text, m.start()), u16(text, m.end())) if m else None

        for key in ("no_prepayment_claim", "payment_upfront"):
            s = span(HERO_FRAGMENTS[key])
            assert s, f"{HERO_AD}: fragment {key} not found"
            notes.append({"key": key, "start": s[0], "end": s[1]})
        # the name as the ad spells it (not inside an @handle), found again in its masked form
        s = None
        for m in name_pattern(name).finditer(hero["text"]):
            if hero["text"][max(0, m.start() - 1)] != "@":
                s = span(re.escape(mask_name(m.group())))
                break
        assert s, f"{HERO_AD}: agency name not found"
        notes.append({"key": "agency", "start": s[0], "end": s[1], "status": status[name]})
        if phone:
            s = span(re.escape(mask_phone(phone)))
            assert s, f"{HERO_AD}: phone not found"
            notes.append({"key": "phone", "start": s[0], "end": s[1], "other_ads": hero_seen})
        notes.sort(key=lambda x: x["start"])
        r = results[hi]
        hx = extractions[hi]
        extracted = {  # what extraction read from this ad (masked), for the pipeline's first step
            "source": hx.source,
            "agency_name": masker.text(hx.agency_name) if hx.agency_name else None,
            "phones": [mask_phone(p) for p in hx.phones],
            "cards": [mask_card(c) for c in hx.cards],
            "country_code": hx.country_code,
            "amount": hx.amount,
            "currency": hx.currency,
            "asks_money": hx.asks_money,
        }
        hero_out = {
            "id": hero["id"],
            "text": text,
            "channel": channel_label(hero["channel"]),
            "date": hero["updated_at"],
            "agency": display(name),
            "verdict": r.risk.level,
            "flags": [{"code": f.code, "weight": f.weight} for f in r.flags],
            "notes": notes,
            "extracted": extracted,
            "source_url": None,  # its agency is masked
        }

    # ---- the ad beside the law sheet ----
    law_out = None
    law_ad = next((a for a in ads if a["id"] == LAW_AD), None)
    if law_ad:
        li = ads.index(law_ad)
        assert status.get(law_ad["agency_name"]) in ("not_found", "left_registry"), f"{LAW_AD}: agency in registry"
        text = re.sub(r"\s*Axborot kanallarimizni kuzatib boring.*$", "", masker.text(law_ad["text"])).strip()
        m = re.search(LAW_FRAGMENT, text, re.I)
        assert m, f"{LAW_AD}: payment fragment not found"
        law_out = {
            "id": law_ad["id"],
            "text": text,
            "channel": channel_label(law_ad["channel"]),
            "date": law_ad["updated_at"],
            "agency": display(law_ad["agency_name"]),
            "verdict": results[li].risk.level,
            "flags": [{"code": f.code, "weight": f.weight} for f in results[li].flags],
            "highlight": {"start": u16(text, m.start()), "end": u16(text, m.end())},
            "source_url": None,
        }

    # ---- how the model did ----
    def coverage(exs: list[Extraction]) -> list[dict]:
        fields = {
            "agency_name": lambda e: bool(e.agency_name),
            "phone": lambda e: bool(e.phones),
            "card": lambda e: bool(e.cards),
            "country": lambda e: bool(e.country_code),
            "price": lambda e: e.amount is not None,
        }
        out = []
        for key, got in fields.items():
            k = sum(got(e) for e in exs)
            out.append({"field": key, "ads": k, "share": share(k, len(exs))})
        return out

    labelled_agency = [i for i, a in enumerate(ads) if a["agency_name"]]
    labelled_phone = [i for i, a in enumerate(ads) if a["phones"]]

    def agency_recall(exs: list[Extraction]) -> dict:
        hits = sum(1 for i in labelled_agency if exs[i].agency_name
                   and best_match(exs[i].agency_name, {"x": normalize_name(ads[i]["agency_name"])}, threshold=80))
        return {"labelled": len(labelled_agency), "matched": hits, "share": share(hits, len(labelled_agency))}

    def phone_recall(exs: list[Extraction]) -> dict:
        hits = sum(1 for i in labelled_phone
                   if {normalize_phone(p) for p in ads[i]["phones"]} <= {normalize_phone(p) for p in exs[i].phones})
        return {"labelled": len(labelled_phone), "matched": hits, "share": share(hits, len(labelled_phone))}

    regex_exs = [extract_regex(a["text"]) for a in ads]
    agreement = None
    if llm_ok:
        both = [i for i, e in enumerate(extractions) if e.source == "llm"]
        same = sum(results[i].risk.level == regex_results[i].risk.level for i in both)
        pairs = Counter((results[i].risk.level, regex_results[i].risk.level) for i in both)
        agreement = {
            "ads": len(both),
            "same_level": same,
            "share": share(same, len(both)),
            "regex_levels": {lv: sum(regex_results[i].risk.level == lv for i in both) for lv in LEVELS},
            "pairs": [{"llm": a, "regex": b, "ads": k} for (a, b), k in sorted(pairs.items(), key=lambda x: -x[1])],
        }

    msg = commit_message(FP_COMMIT)
    fp_fixes = None
    if msg:
        found = [k for k, needle in FP_KEYS.items() if needle in msg]
        if found:
            fp_fixes = {"commit": FP_COMMIT, "fixes": found}

    no_price = sum(e.amount is None for e in extractions)
    # segment.detect looks for "eps" as a substring, so "Resepshn" (receptionist) reads as Korea EPS
    eps_misread = sum(r.segment == "korea_eps" and (r.country is None or r.country.code != "KR") for r in results)
    limitations = [
        {"key": "price_missing", "ads": no_price, "of": n},
        {"key": "no_cards", "ads": totals["ads_with_card"], "of": n},
        {"key": "unknown_verdict", "ads": verdicts["unknown"], "of": n},
        *([{"key": "eps_misread", "ads": eps_misread, "of": n}] if eps_misread else []),
        {"key": "few_channels", "channels": totals["channels"]},
    ]
    if path == "regex":
        limitations.insert(0, {"key": "regex_no_names", "ads": len(labelled_agency), "of": n})
    if use_llm and llm_ok < n:
        limitations.insert(0, {"key": "llm_failed", "ads": n - llm_ok, "of": n})

    model = {
        "coverage": coverage(extractions),
        "regex_coverage": coverage(regex_exs) if llm_ok else None,
        "agency_recall": agency_recall(extractions),
        "phone_recall": phone_recall(extractions),
        "agreement": agreement,
        "fp_fixes": fp_fixes,
        "limitations": limitations,
    }

    out = {
        "generated_at": date.today().isoformat(),
        "data_as_of": as_of.isoformat(),
        "extraction": {
            "path": path,
            "model": settings.llm_model if llm_ok else None,
            "llm_ads": llm_ok,
            "regex_ads": n - llm_ok,
        },
        "files": {
            "ads": "backend/data/clean/ads.json",
            "registry": "backend/data/clean/agencies.csv",
            "revocations": "backend/data/clean/revocations.csv",
            "pipeline": "app.services.check.build_result",
            "script": "scripts/build_evidence.py",
        },
        "totals": totals,
        "verdicts": verdicts,
        "flags": flags,
        "channels": channels,
        "shared": shared,
        "samples": samples,
        "hero": hero_out,
        "law_case": law_out,
        "sources": sources,
        "model": model,
        "rules": rule_sources(),
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    # the open-data fixture, from the backend's own GET /datasets (row counts were typed in before)
    DATASETS_OUT.write_text(json.dumps(datasets, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    get_engine().dispose()
    print(f"\npath {path} (llm {llm_ok}/{n})  verdicts {verdicts}")
    print(f"wrote {OUT.relative_to(REPO)}, {DATASETS_OUT.relative_to(REPO)}")


if __name__ == "__main__":
    main()
