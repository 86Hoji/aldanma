"""Fuzzy agency / sponsor name matching (rapidfuzz). Names are normalised first (app.engine.names)."""

from rapidfuzz import fuzz, process

from app.engine.names import normalize_name

MATCH_THRESHOLD = 85


def fold(name: str) -> str:
    """Spelling-insensitive key: Cyrillic 'кс' and Latin 'x', Uzbek 'x'/'h'/'kh', doubled letters."""
    t = name.replace("ks", "x").replace("kh", "x").replace("h", "x").replace("yo", "e").replace("w", "v")
    out = []
    for ch in t:
        if not out or out[-1] != ch or ch == " ":
            out.append(ch)
    return "".join(out)


def _folded(candidates: dict[str, str]) -> dict[str, str]:
    return {k: fold(v) for k, v in candidates.items()}


def _strict(a: str, b: str, **_: object) -> float:
    return max(fuzz.token_sort_ratio(a, b), fuzz.ratio(a.replace(" ", ""), b.replace(" ", "")))


def best_match(name: str, candidates: dict[str, str], threshold: float = MATCH_THRESHOLD) -> tuple[str, float] | None:
    """Link a name to one candidate {id: normalised name}. Returns (id, score 0..1) or None.

    Strict scorer first; then token-set (subset) matching, accepted only when it is unambiguous,
    so "Talantum" finds "Talantum group" but "Work" does not grab "Work expert".
    """
    q = fold(normalize_name(name))
    if not q or not candidates:
        return None
    candidates = _folded(candidates)
    hit = process.extractOne(q, candidates, scorer=_strict)
    if hit and hit[1] >= threshold:
        return hit[2], hit[1] / 100
    ranked = process.extract(q, candidates, scorer=fuzz.token_set_ratio, limit=2)
    if ranked and ranked[0][1] >= 95 and (len(ranked) == 1 or ranked[0][1] - ranked[1][1] >= 10):
        other = candidates[ranked[0][2]]
        if min(len(q), len(other)) / max(len(q), len(other)) >= 0.5:  # the shared part is most of the name
            return ranked[0][2], 0.9
    return None


def search(query: str, candidates: dict[str, str], limit: int = 10, cutoff: float = 50) -> list[tuple[str, float]]:
    """Lenient ranking for the search box: partial words and typos are fine."""
    q = fold(normalize_name(query))
    if not q:
        return []
    candidates = _folded(candidates)
    hits = process.extract(q, candidates, scorer=fuzz.WRatio, limit=limit, score_cutoff=cutoff)
    return [(key, round(score / 100, 2)) for _, score, key in hits]
