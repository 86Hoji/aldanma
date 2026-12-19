"""Bot-only endpoints (X-Internal-Token). Not part of the public contract: hidden from /openapi.json.

POST /internal/family/accept — the relative pressed t.me/<bot>?start=fam_XXXX.
DELETE /internal/family/{member_id} — unlink (both directions).
"""

from fastapi import APIRouter, Depends
from pydantic import BaseModel

from app.api.deps import CallerDep, LangQuery
from app.db.session import DbDep
from app.errors import ApiError
from app.services import personal

router = APIRouter(prefix="/internal", tags=["internal"], include_in_schema=False)


def bot_only(caller: CallerDep, lang: LangQuery = "uz"):
    if caller.kind != "internal":
        raise ApiError("unauthorized", lang=lang)
    return caller


class AcceptInvite(BaseModel):
    code: str
    telegram_user_id: int
    first_name: str | None = None
    lang: str = "uz"


class Accepted(BaseModel):
    owner_first_name: str | None
    owner_id: int


@router.post("/family/accept", response_model=Accepted, dependencies=[Depends(bot_only)])
def accept(body: AcceptInvite, db: DbDep) -> Accepted:
    lang = "ru" if body.lang == "ru" else "uz"
    owner = personal.accept_invite(db, body.code, body.telegram_user_id, body.first_name, lang)
    return Accepted(owner_first_name=owner.first_name, owner_id=owner.id)


@router.delete("/family/{member_id}", status_code=204, dependencies=[Depends(bot_only)])
def unlink(member_id: str, telegram_user_id: int, db: DbDep, lang: LangQuery = "uz") -> None:
    personal.remove_member(db, telegram_user_id, member_id, lang)
