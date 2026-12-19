"""POST /check and GET /checks/{id}.

Fixture-backed for now: picks a demo CheckResult by keywords, like the web mocks do.
Replaced by the engine (extract → segment → rules → graph) in step 3.
"""

import logging
from typing import Annotated

from fastapi import APIRouter, File, Form, Request, UploadFile

from app.errors import ApiError
from app.fixtures import load
from app.models import CheckResult
from app.models.common import ClientSource, Lang
from app.store import store

log = logging.getLogger("aldanma.check")
router = APIRouter(tags=["check"])

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
MAX_FILE_BYTES = 10 * 1024 * 1024
NEED_INPUT = {"uz": "Matn, fayl yoki havola yuboring", "ru": "Отправьте текст, файл или ссылку"}
TOO_BIG = {"uz": "Fayl 10 MB dan katta", "ru": "Файл больше 10 МБ"}
DEMO_CHECKS = ("check_thailand_red", "check_wat_usa_red", "check_licensed_green")


def _pick_fixture(text: str) -> str:
    t = text.lower()
    if any(k in t for k in ("thailand", "tailand", "таиланд", "тайланд")):
        return "check_thailand_red"
    if any(k in t for k in ("work and travel", "work & travel", "usa", "j-1", "j1", "сша", "aqsh")):
        return "check_wat_usa_red"
    return "check_licensed_green"


def _demo_check(fixture: str) -> CheckResult:
    return CheckResult.model_validate(load(fixture))


@router.post("/check", response_model=CheckResult)
async def create_check(
    request: Request,
    source: Annotated[ClientSource, Form()],
    text: Annotated[str | None, Form()] = None,
    url: Annotated[str | None, Form()] = None,
    file: Annotated[UploadFile | None, File(description="jpg, png, webp or pdf")] = None,
    lang: Annotated[Lang, Form()] = "uz",
) -> CheckResult:
    text = (text or "").strip() or None
    url = (url or "").strip() or None
    if file is not None and not file.filename:
        file = None
    if not (text or url or file):
        raise ApiError("bad_request", NEED_INPUT[lang], lang)

    if file is not None:
        if file.content_type not in ALLOWED_TYPES:
            raise ApiError("unsupported_input", lang=lang)
        data = await file.read()
        if len(data) > MAX_FILE_BYTES:
            raise ApiError("bad_request", TOO_BIG[lang], lang)

    result = _demo_check(_pick_fixture(" ".join(filter(None, [text, url]))))
    store.checks[result.id] = result
    request.state.check_id = result.id
    log.info("check %s source=%s lang=%s level=%s", result.id, source, lang, result.risk.level)
    return result


@router.get("/checks/{check_id}", response_model=CheckResult)
def get_check(check_id: str, lang: Lang = "uz") -> CheckResult:
    if check_id in store.checks:
        return store.checks[check_id]
    for fixture in DEMO_CHECKS:
        result = _demo_check(fixture)
        if result.id == check_id:
            return result
    raise ApiError("not_found", lang=lang)
