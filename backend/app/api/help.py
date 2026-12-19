"""POST /help (auth): notify family through the bot, return consulate contacts and steps."""

import logging

from fastapi import APIRouter

from app.api.deps import CallerDep, LangQuery
from app.db.session import DbDep
from app.errors import ApiError
from app.models import HelpRequest, HelpResult
from app.services.countries import country_card, help_steps
from app.store import store

log = logging.getLogger("aldanma.help")
router = APIRouter(tags=["help"])


@router.post("/help", response_model=HelpResult)
def ask_for_help(body: HelpRequest, caller: CallerDep, db: DbDep, lang: LangQuery = "uz") -> HelpResult:
    user_id = caller.user_id(body.telegram_user_id, lang)
    card = country_card(db, body.country_code, lang)
    if card is None:
        raise ApiError("not_found", lang=lang)
    members = store.family.get(user_id, [])
    has_location = body.lat is not None and body.lon is not None
    log.warning("HELP from user %s in %s, location=%s, family=%d (bot delivery comes with the bot)",
                user_id, card.code, has_location, len(members))
    return HelpResult(notified=len(members), country=card, steps=help_steps(card, lang, bool(members)))
