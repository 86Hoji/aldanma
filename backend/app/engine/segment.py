"""Segment = which rulebook applies. Keyword rules win over the LLM guess (they are checkable)."""

import re

from app.engine.extract import Extraction

KEYWORDS = {
    "wat_usa": ["work and travel", "work & travel", "j-1", "j1 viza", "summer work travel", "wat usa", "ворк энд тревел"],
    "wat_europe": ["student work europe", "yozgi ish (talabalar)", "talabalar uchun yozgi ish"],
}


# whole words only: "Resepshn" (reception) contains "eps"
EPS = re.compile(r"\b(eps|eps-topik|topik)\b", re.I)
KOREA = re.compile(r"koreya|корея|korea|кореи|корею|\be-?9\b", re.I)


def detect(ex: Extraction) -> str:
    if not ex.is_about_work_abroad and ex.segment == "unknown":
        return "unknown"
    low = ex.ad_text.lower()
    if any(k in low for k in KEYWORDS["wat_usa"]) or ex.visa_type == "j1" or ex.sponsor:
        if ex.country_code in (None, "US"):
            return "wat_usa"
        return "wat_europe"
    korea = bool(KOREA.search(low)) or ex.country_code == "KR"
    if korea and (EPS.search(low) or ex.visa_type == "e9"):
        return "korea_eps"
    if ex.segment == "korea_eps" and not korea:
        return "labor_agency"  # the EPS rulebook only applies to Korea
    if ex.segment != "unknown":
        return ex.segment
    return "labor_agency" if ex.is_about_work_abroad else "unknown"
