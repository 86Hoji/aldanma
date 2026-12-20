"""How often a card / phone appears in complaint ads (the `ads` table, is_complaint)."""

from sqlalchemy.orm import Session

from app.db.models import Ad
from app.engine.normalize import normalize_card, normalize_phone, text_fingerprint


def seen_count(db: Session, cards: list[str], phones: list[str], exclude_ad: str | None = None,
               text: str | None = None) -> int:
    """Number of distinct complaint ads that share at least one card or phone.

    `text` is the ad being checked: a copy of it in the base is the same ad, not another one.
    """
    own = text_fingerprint(text) if text else None
    cards_n = {normalize_card(c) for c in cards}
    phones_n = {normalize_phone(p) for p in phones}
    if not (cards_n or phones_n):
        return 0
    hits = 0
    for ad in db.query(Ad).filter(Ad.is_complaint.is_(True)).all():
        if ad.id == exclude_ad or (own and text_fingerprint(ad.text) == own):
            continue
        if cards_n & set(ad.cards) or phones_n & set(ad.phones):
            hits += 1
    return hits
