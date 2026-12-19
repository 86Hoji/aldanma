"""Segment = which rulebook applies. Keyword rules win over the LLM guess (they are checkable)."""

from app.engine.extract import Extraction

KEYWORDS = {
    "korea_eps": ["eps", "topik", "e-9", "e9 viza", "koreya", "корея", "korea"],
    "wat_usa": ["work and travel", "work & travel", "j-1", "j1 viza", "summer work travel", "wat usa", "ворк энд тревел"],
    "wat_europe": ["student work europe", "yozgi ish (talabalar)", "talabalar uchun yozgi ish"],
}


def detect(ex: Extraction) -> str:
    if not ex.is_about_work_abroad and ex.segment == "unknown":
        return "unknown"
    low = ex.ad_text.lower()
    if any(k in low for k in KEYWORDS["wat_usa"]) or ex.visa_type == "j1" or ex.sponsor:
        if ex.country_code in (None, "US"):
            return "wat_usa"
        return "wat_europe"
    if any(k in low for k in KEYWORDS["korea_eps"]) and ("eps" in low or "topik" in low or ex.visa_type == "e9"):
        return "korea_eps"
    if ex.segment != "unknown":
        return ex.segment
    return "labor_agency" if ex.is_about_work_abroad else "unknown"
