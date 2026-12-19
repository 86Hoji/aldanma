"""POST /check and GET /checks/{id}: the real engine (app.services.check)."""

import logging
from typing import Annotated

from fastapi import APIRouter, File, Form, Request, UploadFile

from app.db.session import DbDep
from app.engine.inputs import AdInput, from_file, from_url
from app.errors import ApiError
from app.fixtures import load
from app.models import CheckResult
from app.models.common import ClientSource, Lang
from app.services import check as service

log = logging.getLogger("aldanma.check")
router = APIRouter(tags=["check"])

ALLOWED_TYPES = {"image/jpeg", "image/png", "image/webp", "application/pdf"}
MAX_FILE_BYTES = 10 * 1024 * 1024
MAX_TEXT = 8000
NEED_INPUT = {"uz": "Matn, fayl yoki havola yuboring", "ru": "Отправьте текст, файл или ссылку"}
TOO_BIG = {"uz": "Fayl 10 MB dan katta", "ru": "Файл больше 10 МБ"}
DEMO_CHECKS = ("check_thailand_red", "check_wat_usa_red", "check_licensed_green")


@router.post("/check", response_model=CheckResult)
def create_check(
    request: Request,
    db: DbDep,
    source: Annotated[ClientSource, Form()],
    text: Annotated[str | None, Form()] = None,
    url: Annotated[str | None, Form()] = None,
    file: Annotated[UploadFile | None, File(description="jpg, png, webp or pdf")] = None,
    lang: Annotated[Lang, Form()] = "uz",
) -> CheckResult:
    text = (text or "").strip()[:MAX_TEXT] or None
    url = (url or "").strip() or None
    if file is not None and not file.filename:
        file = None
    if not (text or url or file):
        raise ApiError("bad_request", NEED_INPUT[lang], lang)

    ad = AdInput()
    if file is not None:
        if file.content_type not in ALLOWED_TYPES:
            raise ApiError("unsupported_input", lang=lang)
        data = file.file.read(MAX_FILE_BYTES + 1)
        if len(data) > MAX_FILE_BYTES:
            raise ApiError("bad_request", TOO_BIG[lang], lang)
        ad = from_file(data, file.content_type, lang)
    elif url:
        ad = from_url(url, lang)
    if text:  # text sent together with a file is a caption: read both
        ad.text = f"{text}\n\n{ad.text}".strip() if ad.text else text

    result = service.run_check(db, ad, lang, source)
    request.state.check_id = result.id
    return result


@router.get("/checks/{check_id}", response_model=CheckResult)
def get_check(check_id: str, db: DbDep, lang: Lang = "uz") -> CheckResult:
    return find_check(db, check_id, lang)


def find_check(db, check_id: str, lang: Lang = "uz") -> CheckResult:
    found = service.get_check(db, check_id)
    if found:
        return found
    for fixture in DEMO_CHECKS:  # stable ids the web mocks link to
        result = CheckResult.model_validate(load(fixture))
        if result.id == check_id:
            return result
    raise ApiError("not_found", lang=lang)
