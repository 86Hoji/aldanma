"""POST /payee/check: how often a card / phone appears in complaint ads."""

from fastapi import APIRouter

from app.api.deps import LangQuery
from app.db.session import DbDep
from app.engine.normalize import mask_card, mask_phone
from app.models import PayeeCheckRequest, PayeeCheckResult
from app.services.payee import seen_count

router = APIRouter(tags=["payee"])

TEXTS = {
    "seen": {"uz": "Bu raqam shikoyat qilingan {n} ta e'londa uchragan", "ru": "Этот номер встречался в {n} объявлениях с жалобами"},
    "unseen": {
        "uz": "Bu raqam shikoyatlar bazasida uchramadi. Bu kafolat emas: baza to'liq emas",
        "ru": "Этого номера нет в базе жалоб. Это не гарантия: база неполная",
    },
}


@router.post("/payee/check", response_model=PayeeCheckResult)
def check_payee(body: PayeeCheckRequest, db: DbDep, lang: LangQuery = "uz") -> PayeeCheckResult:
    is_card = body.type == "card"
    masked = mask_card(body.value) if is_card else mask_phone(body.value)
    seen = seen_count(db, [body.value] if is_card else [], [] if is_card else [body.value])
    text = TEXTS["seen"][lang].format(n=seen) if seen else TEXTS["unseen"][lang]
    return PayeeCheckResult(masked=masked, seen_count=seen, risk_level="high" if seen else "green", text=text)
