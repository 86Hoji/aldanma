"""Ad → structured facts. The LLM only reads (and does OCR on screenshots); it never judges.

Flow: LLM with a strict JSON schema → Pydantic validation → one retry → regex fallback (text only).
"""

import logging
import re
from typing import Literal

from pydantic import BaseModel, Field, ValidationError, field_validator

from app.engine.llm import LLMError, get_llm
from app.engine.llm.base import Image
from app.engine.normalize import digits, normalize_card, normalize_phone

log = logging.getLogger("aldanma.extract")

Pressure = Literal["free_ticket", "time_pressure", "guaranteed_job", "no_experience", "high_salary", "no_language"]


class Extraction(BaseModel):
    is_about_work_abroad: bool
    ad_text: str
    segment: Literal["labor_agency", "korea_eps", "wat_usa", "wat_europe", "unknown"]
    country_code: str | None
    agency_name: str | None
    # who agency_name is: an intermediary that places people (needs a licence in Uzbekistan), a foreign employer
    # hiring directly, the state Migration Agency, or unclear
    agency_role: Literal["intermediary", "employer", "state", "unknown"] | None = None
    phones: list[str]
    cards: list[str]
    telegram_handles: list[str]
    amount: float | None
    currency: str | None
    payment_method: Literal["personal_card", "company_account", "cash", "crypto", "unknown"] | None
    visa_type: Literal["work", "tourist", "student", "j1", "e9", "unknown"] | None
    sponsor: str | None
    asks_payment_before_departure: bool
    contract_before_departure: Literal["yes", "no", "not_mentioned"]
    pressure: list[Pressure] = Field(default_factory=list)
    source: Literal["llm", "regex"] = "llm"

    @field_validator("country_code")
    @classmethod
    def _iso2(cls, v: str | None) -> str | None:
        v = (v or "").strip().upper()
        return v if re.fullmatch(r"[A-Z]{2}", v) else None

    @field_validator("phones")
    @classmethod
    def _phones(cls, v: list[str]) -> list[str]:
        out = []
        for p in v:
            n = normalize_phone(p)
            if len(digits(n)) >= 9 and n not in out:
                out.append(n)
        return out

    @field_validator("cards")
    @classmethod
    def _cards(cls, v: list[str]) -> list[str]:
        out = []
        for c in v:
            n = normalize_card(c)
            if 13 <= len(n) <= 19 and n not in out:
                out.append(n)
        return out

    @property
    def asks_money(self) -> bool:
        return bool(self.asks_payment_before_departure or (self.amount and self.amount > 0))


_N = {"type": "null"}


def _nullable(schema: dict) -> dict:
    return {"anyOf": [schema, _N]}


SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "is_about_work_abroad": {"type": "boolean", "description": "Offer of work, study-work or Work and Travel outside Uzbekistan"},
        "ad_text": {"type": "string", "description": "Only for images: faithful transcription of the visible text (OCR). Empty string when the ad was given as text"},
        "segment": {"type": "string", "enum": ["labor_agency", "korea_eps", "wat_usa", "wat_europe", "unknown"]},
        "country_code": _nullable({"type": "string", "description": "ISO 3166-1 alpha-2 of the destination country"}),
        "agency_name": _nullable({"type": "string", "description": "Company / agency name exactly as written"}),
        "agency_role": _nullable({"type": "string", "enum": ["intermediary", "employer", "state", "unknown"]}),
        "phones": {"type": "array", "items": {"type": "string"}},
        "cards": {"type": "array", "items": {"type": "string"}, "description": "Bank card numbers (digits)"},
        "telegram_handles": {"type": "array", "items": {"type": "string"}},
        "amount": _nullable({"type": "number", "description": "Money the reader is asked to pay"}),
        "currency": _nullable({"type": "string", "description": "ISO 4217: USD, UZS, EUR, RUB..."}),
        "payment_method": _nullable({"type": "string", "enum": ["personal_card", "company_account", "cash", "crypto", "unknown"]}),
        "visa_type": _nullable({"type": "string", "enum": ["work", "tourist", "student", "j1", "e9", "unknown"]}),
        "sponsor": _nullable({"type": "string", "description": "J-1 sponsor organisation, as written"}),
        "asks_payment_before_departure": {"type": "boolean"},
        "contract_before_departure": {"type": "string", "enum": ["yes", "no", "not_mentioned"]},
        "pressure": {"type": "array", "items": {"type": "string", "enum": list(Pressure.__args__)}},
    },
    "required": [
        "is_about_work_abroad", "ad_text", "segment", "country_code", "agency_name", "agency_role", "phones", "cards",
        "telegram_handles", "amount", "currency", "payment_method", "visa_type", "sponsor",
        "asks_payment_before_departure", "contract_before_departure", "pressure",
    ],
}

SYSTEM = """You read job-abroad and Work and Travel ads from Uzbekistan (Uzbek Latin, Uzbek Cyrillic, Russian, mixed).
Extract facts only. Do not judge whether the ad is a scam.

Rules:
- Copy names, phones and card numbers exactly as written. Do not invent anything; use null or [] when absent.
- segment: korea_eps = Korea via EPS / TOPIK; wat_usa = Work and Travel / J-1 in the USA; wat_europe = student summer work in Europe;
  labor_agency = any other job abroad through an agency or recruiter; unknown = not about work abroad.
- agency_role, about agency_name: intermediary = an agency, recruiter or consulting firm that places people abroad;
  employer = the foreign company that will employ the reader and hires directly; state = the Uzbek Migration Agency
  (Migratsiya agentligi) or another state body runs the program; unknown when unclear. When the Migration Agency runs a
  program together with a foreign company, agency_name is the company and agency_role is state.
- amount: what the reader is asked to pay (fee, prepayment, "hujjatlar uchun"), not the salary. Convert "1,5 mln so'm" to 1500000 UZS.
- payment_method personal_card when money goes to a card number or a person; company_account for a bank account of a company.
- visa_type: what the ad says or clearly implies ("turistik viza bilan" → tourist).
- pressure: free_ticket ("bilet bepul"), time_pressure ("joylar tugayapti", "faqat bugun"), guaranteed_job ("100% kafolat"),
  no_experience ("tajriba shart emas"), high_salary (salary clearly far above the market), no_language ("til bilish shart emas").
- ad_text: for images, the full transcription of the visible text; for text-only ads, an empty string."""


def extract_llm(text: str, images: list[Image]) -> Extraction:
    llm = get_llm()
    prompt = f"Ad:\n<<<\n{text}\n>>>" if text else "The ad is in the attached image(s)."
    last: Exception | None = None
    for attempt in (1, 2):
        try:
            data = llm.extract(SYSTEM, prompt, images, SCHEMA, "job_ad")
            ocr = (data.get("ad_text") or "").strip() if images else ""
            data["ad_text"] = "\n\n".join(filter(None, [text, ocr]))
            return Extraction.model_validate({**data, "source": "llm"})
        except (LLMError, ValidationError) as e:
            last = e
            log.warning("extraction attempt %d failed: %s", attempt, e)
            if isinstance(e, LLMError) and "HTTP 4" in str(e) and "429" not in str(e):
                break  # bad request / auth: retrying will not help
    raise LLMError(str(last))


# ---------- regex fallback (when the LLM is down; text input only) ----------

PHONE_RE = re.compile(r"(?:\+?998[\s\-()]*)?\(?\d{2}\)?[\s\-]*\d{3}[\s\-]*\d{2}[\s\-]*\d{2}")
CARD_RE = re.compile(r"\b(?:8600|9860|5614|6262|4\d{3}|5\d{3})(?:[\s\-]?\d{4}){3}\b")
MONEY_RE = re.compile(
    r"(?P<pre>\$|€)\s?(?P<a>\d[\d\s.,]*)|(?P<b>\d[\d\s.,]*)\s?(?P<cur>\$|€|usd|dollar|долл\w*|евро|eur|so'?m|сум|sum|mln|млн)",
    re.I,
)
COUNTRIES = {
    "TH": ["tailand", "tayland", "таиланд", "тайланд", "bangkok"], "MM": ["myanma", "мьянм"],
    "PL": ["polsha", "польш", "poland"], "KR": ["koreya", "корея", "korea", "корею"], "US": ["aqsh", "сша", "usa", "amerika", "америк"],
    "DE": ["germaniya", "германи"], "GB": ["angliya", "britaniya", "англи", "британи"], "TR": ["turkiya", "турци"],
    "RU": ["rossiya", "росси"], "JP": ["yaponiya", "япони"], "AE": ["dubay", "дубай", "bae", "оаэ"],
    "CZ": ["chexiya", "чехи"], "LT": ["litva", "литв"], "HR": ["xorvatiya", "хорвати"], "IL": ["isroil", "израил"],
}
PRESSURE_WORDS = {
    "free_ticket": ["bilet bepul", "бесплатный билет", "билет бесплатно", "aviabilet bepul", "билет бепул"],
    "time_pressure": ["joylar tugayapti", "joylar cheklangan", "faqat bugun", "места ограничены", "осталось", "shoshiling", "срочно"],
    "guaranteed_job": ["100%", "kafolat", "гарантия"],
    "no_experience": ["tajriba shart emas", "tajribasiz", "без опыта"],
    "no_language": ["til bilish shart emas", "без знания языка", "tilsiz"],
}


def _amount(text: str) -> tuple[float | None, str | None]:
    for m in MONEY_RE.finditer(text):
        raw = (m.group("a") or m.group("b") or "").replace(" ", "").replace(",", ".")
        cur = (m.group("pre") or m.group("cur") or "").lower()
        try:
            value = float(raw.rstrip("."))
        except ValueError:
            continue
        if cur in ("mln", "млн"):
            return value * 1_000_000, "UZS"
        if cur in ("$", "usd", "dollar") or cur.startswith("долл"):
            return value, "USD"
        if cur in ("€", "eur", "евро"):
            return value, "EUR"
        return value, "UZS"
    return None, None


def extract_regex(text: str) -> Extraction:
    low = text.lower()
    country = next((cc for cc, words in COUNTRIES.items() if any(w in low for w in words)), None)
    amount, currency = _amount(text)
    cards = CARD_RE.findall(text)
    card_digits = {digits(c) for c in cards}
    phones = [p for p in PHONE_RE.findall(text) if digits(p) not in card_digits and not any(digits(p) in c for c in card_digits)]
    pay_words = ("to'lov", "tolov", "oplata", "оплат", "предоплат", "oldindan", "hujjatlar uchun", "за документ")
    abroad_words = ("chet el", "xorij", "за границ", "за рубеж", "work and travel", "viza", "виза") + tuple(
        w for ws in COUNTRIES.values() for w in ws)
    return Extraction(
        is_about_work_abroad=any(w in low for w in abroad_words),
        ad_text=text,
        segment="unknown",
        country_code=country,
        agency_name=None,
        phones=phones,
        cards=cards,
        telegram_handles=re.findall(r"@[A-Za-z0-9_]{4,}", text),
        amount=amount,
        currency=currency,
        payment_method="personal_card" if cards else None,
        visa_type="tourist" if any(w in low for w in ("turistik", "туристическ", "tourist")) else None,
        sponsor=None,
        asks_payment_before_departure=bool(cards) or any(w in low for w in pay_words),
        contract_before_departure="not_mentioned",
        pressure=[k for k, ws in PRESSURE_WORDS.items() if any(w in low for w in ws)],
        source="regex",
    )
