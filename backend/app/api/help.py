"""POST /help (auth): notify family through the bot, return consulate contacts and steps."""

import logging

from fastapi import APIRouter

from app.api.deps import CallerDep, LangQuery, current_user_id
from app.db.session import DbDep
from app.errors import ApiError
from app.models import HelpRequest, HelpResult
from app.services import personal
from app.services.countries import country_card, help_steps

log = logging.getLogger("aldanma.help")
router = APIRouter(tags=["help"])


@router.post("/help", response_model=HelpResult)
def ask_for_help(body: HelpRequest, caller: CallerDep, db: DbDep, lang: LangQuery = "uz") -> HelpResult:
    user_id = current_user_id(caller, body.telegram_user_id, db, lang)
    code = (body.country_code or "").upper() or personal.current_country(db, user_id) or ""
    card = country_card(db, code, lang)
    if card is None:
        raise ApiError("not_found", lang=lang)
    notified = personal.ask_for_help(db, user_id, lambda member_lang: country_card(db, code, member_lang),
                                     body.lat, body.lon, body.message)
    # no location or message text in the log: only that help was asked and how many relatives were reached
    log.warning("HELP user=%s country=%s notified=%d", user_id, code, notified)
    return HelpResult(notified=notified, country=card, steps=help_steps(card, lang, notified > 0))
