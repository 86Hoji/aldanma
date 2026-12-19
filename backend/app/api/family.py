"""Family shield (auth): invite, members, share a verdict through the bot."""

import logging

from fastapi import APIRouter

from app.api.deps import CallerDep, LangQuery, current_user_id
from app.db.session import DbDep
from app.models import FamilyInvite, FamilyMe, FamilyShareRequest, FamilyShareResult, InternalUser
from app.services import personal

log = logging.getLogger("aldanma.family")
router = APIRouter(tags=["family"])


@router.post("/family/invite", response_model=FamilyInvite)
def create_invite(caller: CallerDep, db: DbDep, body: InternalUser | None = None,
                  lang: LangQuery = "uz") -> FamilyInvite:
    user_id = current_user_id(caller, body.telegram_user_id if body else None, db, lang)
    invite = personal.create_invite(db, user_id)
    return FamilyInvite(deep_link=personal.invite_link(invite.code), expires_at=personal._aware(invite.expires_at))


@router.get("/family/me", response_model=FamilyMe)
def my_family(caller: CallerDep, db: DbDep, telegram_user_id: int | None = None, lang: LangQuery = "uz") -> FamilyMe:
    return FamilyMe(members=personal.members_out(db, current_user_id(caller, telegram_user_id, db, lang)))


@router.post("/family/share", response_model=FamilyShareResult)
def share_check(body: FamilyShareRequest, caller: CallerDep, db: DbDep, lang: LangQuery = "uz") -> FamilyShareResult:
    from app.api.check import find_check

    user_id = current_user_id(caller, body.telegram_user_id, db, lang)
    check = find_check(db, body.check_id, lang)  # not_found if the check does not exist
    sent = personal.share_check(db, user_id, check)
    log.info("share %s from user %s: delivered to %d", body.check_id, user_id, sent)
    return FamilyShareResult(sent_to=sent)
