"""POST /payee/check. Counts come from the complaint ads; for now from the demo check fixtures."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.engine.normalize import mask_card, mask_phone
from app.fixtures import load
from app.models import CheckResult, PayeeCheckRequest, PayeeCheckResult

router = APIRouter(tags=["payee"])

TEXTS = {
    "seen": {"uz": "Bu raqam yana {n} ta e'londa uchragan", "ru": "Этот номер встречался ещё в {n} объявлениях"},
    "unseen": {
        "uz": "Bu raqam shikoyatlar bazasida uchramadi",
        "ru": "Этого номера нет в базе жалоб",
    },
}


def _seen_counts() -> dict[str, int]:
    counts: dict[str, int] = {}
    for name in ("check_thailand_red", "check_wat_usa_red", "check_licensed_green"):
        check = CheckResult.model_validate(load(name))
        if check.payee:
            for value in check.extracted.cards + [mask_phone(p) for p in check.extracted.phones]:
                counts[value] = check.payee.seen_count
    return counts


@router.post("/payee/check", response_model=PayeeCheckResult)
def check_payee(body: PayeeCheckRequest, lang: LangQuery = "uz") -> PayeeCheckResult:
    masked = mask_card(body.value) if body.type == "card" else mask_phone(body.value)
    seen = _seen_counts().get(masked, 0)
    text = TEXTS["seen"][lang].format(n=seen) if seen else TEXTS["unseen"][lang]
    return PayeeCheckResult(masked=masked, seen_count=seen, risk_level="high" if seen else "green", text=text)
