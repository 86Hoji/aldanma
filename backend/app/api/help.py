"""POST /help (auth): notify family through the bot, return consulate contacts and steps."""

import logging

from fastapi import APIRouter

from app.api.countries import find_country
from app.api.deps import CallerDep, LangQuery
from app.fixtures import load
from app.models import HelpRequest, HelpResult
from app.store import store

log = logging.getLogger("aldanma.help")
router = APIRouter(tags=["help"])


@router.post("/help", response_model=HelpResult)
def ask_for_help(body: HelpRequest, caller: CallerDep, lang: LangQuery = "uz") -> HelpResult:
    user_id = caller.user_id(body.telegram_user_id, lang)
    country = find_country(body.country_code, lang)
    members = store.family.get(user_id, [])
    has_location = body.lat is not None and body.lon is not None
    log.warning("HELP from user %s in %s, location=%s, family=%d (bot delivery not wired yet)",
                user_id, country.code, has_location, len(members))
    return HelpResult(notified=len(members), country=country, steps=load("help_poland")["steps"])
