"""Errors in the contract shape: {"error": {"code": ..., "message": ...}}."""

import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from starlette.exceptions import HTTPException as StarletteHTTPException

from app.models.common import ErrorCode, Lang

log = logging.getLogger("aldanma")

MESSAGES: dict[str, dict[str, str]] = {
    "bad_request": {"uz": "So'rov noto'g'ri", "ru": "Некорректный запрос"},
    "unsupported_input": {
        "uz": "Bu turdagi fayl qo'llab-quvvatlanmaydi",
        "ru": "Этот тип файла не поддерживается",
    },
    "ocr_failed": {"uz": "Rasmdagi matnni o'qib bo'lmadi", "ru": "Не удалось прочитать текст на изображении"},
    "llm_failed": {"uz": "E'lonni tahlil qilib bo'lmadi", "ru": "Не удалось разобрать объявление"},
    "not_found": {"uz": "Topilmadi", "ru": "Не найдено"},
    "unauthorized": {"uz": "Avtorizatsiya talab qilinadi", "ru": "Требуется авторизация"},
    "rate_limited": {"uz": "So'rovlar juda ko'p, keyinroq urinib ko'ring", "ru": "Слишком много запросов, попробуйте позже"},
    "internal": {"uz": "Ichki xato", "ru": "Внутренняя ошибка"},
}

STATUS: dict[str, int] = {
    "bad_request": 400,
    "unsupported_input": 415,
    "ocr_failed": 422,
    "llm_failed": 502,
    "not_found": 404,
    "unauthorized": 401,
    "rate_limited": 429,
    "internal": 500,
}

_STATUS_TO_CODE = {
    400: "bad_request",
    401: "unauthorized",
    403: "unauthorized",
    404: "not_found",
    405: "bad_request",
    413: "bad_request",
    415: "unsupported_input",
    422: "bad_request",
    429: "rate_limited",
}


class ApiError(Exception):
    def __init__(self, code: ErrorCode, message: str | None = None, lang: Lang = "uz"):
        self.code = code
        self.message = message or MESSAGES[code][lang]
        self.status = STATUS[code]


def _lang(request: Request) -> Lang:
    return "ru" if request.query_params.get("lang") == "ru" else "uz"


def error_response(code: str, message: str, status: int) -> JSONResponse:
    return JSONResponse({"error": {"code": code, "message": message}}, status_code=status)


def install_error_handlers(app: FastAPI) -> None:
    @app.exception_handler(ApiError)
    async def _api_error(request: Request, exc: ApiError):
        return error_response(exc.code, exc.message, exc.status)

    @app.exception_handler(StarletteHTTPException)
    async def _http_error(request: Request, exc: StarletteHTTPException):
        code = _STATUS_TO_CODE.get(exc.status_code, "internal")
        return error_response(code, MESSAGES[code][_lang(request)], exc.status_code)

    @app.exception_handler(RequestValidationError)
    async def _validation_error(request: Request, exc: RequestValidationError):
        first = exc.errors()[0] if exc.errors() else {}
        where = ".".join(str(p) for p in first.get("loc", []) if p != "body")
        base = MESSAGES["bad_request"][_lang(request)]
        message = f"{base}: {where} — {first.get('msg', '')}" if where else base
        return error_response("bad_request", message, 400)

    @app.exception_handler(Exception)
    async def _unhandled(request: Request, exc: Exception):
        log.exception("unhandled error on %s %s", request.method, request.url.path)
        return error_response("internal", MESSAGES["internal"][_lang(request)], 500)
