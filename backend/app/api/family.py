"""Family shield (auth): invite, members, share a verdict. Sending through the bot comes in step 5."""

import logging
import secrets
from datetime import UTC, datetime, timedelta

from fastapi import APIRouter

from app.api.deps import CallerDep, LangQuery
from app.config import get_settings
from app.models import FamilyInvite, FamilyMe, FamilyShareRequest, FamilyShareResult, InternalUser
from app.db.session import DbDep
from app.store import Invite, store

log = logging.getLogger("aldanma.family")
router = APIRouter(tags=["family"])

INVITE_TTL = timedelta(hours=24)


@router.post("/family/invite", response_model=FamilyInvite)
def create_invite(caller: CallerDep, body: InternalUser | None = None, lang: LangQuery = "uz") -> FamilyInvite:
    user_id = caller.user_id(body.telegram_user_id if body else None, lang)
    code = secrets.token_urlsafe(6).replace("-", "x").replace("_", "y")
    expires_at = datetime.now(UTC) + INVITE_TTL
    store.invites[code] = Invite(owner_id=user_id, expires_at=expires_at)
    return FamilyInvite(
        deep_link=f"https://t.me/{get_settings().bot_username}?start=fam_{code}",
        expires_at=expires_at,
    )


@router.get("/family/me", response_model=FamilyMe)
def my_family(caller: CallerDep, telegram_user_id: int | None = None, lang: LangQuery = "uz") -> FamilyMe:
    return FamilyMe(members=store.family.get(caller.user_id(telegram_user_id, lang), []))


@router.post("/family/share", response_model=FamilyShareResult)
def share_check(body: FamilyShareRequest, caller: CallerDep, db: DbDep, lang: LangQuery = "uz") -> FamilyShareResult:
    from app.api.check import find_check

    user_id = caller.user_id(body.telegram_user_id, lang)
    find_check(db, body.check_id, lang)  # not_found if the check does not exist
    members = store.family.get(user_id, [])
    log.info("share %s from user %s to %d members (bot delivery not wired yet)", body.check_id, user_id, len(members))
    return FamilyShareResult(sent_to=len(members))
