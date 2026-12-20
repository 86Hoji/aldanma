"""Backend client. Every call is made on behalf of a Telegram user (X-Internal-Token + telegram_user_id)."""

from contextvars import ContextVar
from typing import Any
from urllib.parse import quote

import httpx

from aldanma_bot.config import get_settings


# first name of the Telegram user the current update comes from (set by a middleware in handlers/__init__.py):
# the backend keeps it so family messages can say who asks ("Akmal yordam so'radi"), not "a family member"
current_first_name: ContextVar[str | None] = ContextVar("current_first_name", default=None)


class ApiError(Exception):
    def __init__(self, code: str, message: str, status: int):
        super().__init__(message)
        self.code, self.message, self.status = code, message, status


class Api:
    def __init__(self, base_url: str | None = None, token: str | None = None,
                 transport: httpx.AsyncBaseTransport | None = None):
        s = get_settings()
        self.client = httpx.AsyncClient(
            base_url=(base_url or s.api_url).rstrip("/"),
            headers={"X-Internal-Token": token if token is not None else s.internal_token},
            timeout=httpx.Timeout(s.check_timeout, connect=10),
            transport=transport,
        )

    async def close(self) -> None:
        await self.client.aclose()

    async def _call(self, method: str, path: str, lang: str, **kw: Any) -> Any:
        params = {"lang": lang, **kw.pop("params", {})}
        name = current_first_name.get()
        if name:  # headers are latin-1: percent-encode Cyrillic and Uzbek letters
            kw["headers"] = {**kw.get("headers", {}), "X-Telegram-First-Name": quote(name[:64])}
        try:
            r = await self.client.request(method, path, params=params, **kw)
        except httpx.HTTPError as e:
            raise ApiError("network_error", str(e), 0) from e
        if r.status_code == 204:
            return None
        try:
            data = r.json()
        except ValueError:
            raise ApiError("internal", r.text[:200], r.status_code) from None
        if r.status_code >= 400:
            err = data.get("error", {}) if isinstance(data, dict) else {}
            raise ApiError(err.get("code", "internal"), err.get("message", ""), r.status_code)
        return data

    # ---- check ----
    async def check(self, lang: str, *, text: str | None = None, url: str | None = None,
                    file: tuple[str, bytes, str] | None = None) -> dict:
        data = {"source": "bot", "lang": lang}
        if text:
            data["text"] = text
        if url:
            data["url"] = url
        files = {"file": file} if file else None
        return await self._call("POST", "/check", lang, data=data, files=files)

    async def get_check(self, check_id: str, lang: str) -> dict:
        return await self._call("GET", f"/checks/{check_id}", lang)

    async def payee(self, value: str, kind: str, lang: str) -> dict:
        return await self._call("POST", "/payee/check", lang, json={"value": value, "type": kind})

    async def country(self, iso2: str, lang: str) -> dict:
        return await self._call("GET", f"/countries/{iso2}", lang)

    # ---- personal ----
    async def create_trip(self, user_id: int, lang: str, **trip: Any) -> dict:
        return await self._call("POST", "/trips", lang, json={**trip, "telegram_user_id": user_id})

    async def trips(self, user_id: int, lang: str) -> list[dict]:
        return await self._call("GET", "/trips/me", lang, params={"telegram_user_id": user_id})

    async def invite(self, user_id: int, lang: str) -> dict:
        return await self._call("POST", "/family/invite", lang, json={"telegram_user_id": user_id})

    async def family(self, user_id: int, lang: str) -> list[dict]:
        return (await self._call("GET", "/family/me", lang, params={"telegram_user_id": user_id}))["members"]

    async def share(self, user_id: int, check_id: str, lang: str) -> int:
        r = await self._call("POST", "/family/share", lang, json={"telegram_user_id": user_id, "check_id": check_id})
        return r["sent_to"]

    async def accept_invite(self, user_id: int, code: str, first_name: str | None, lang: str) -> dict:
        return await self._call("POST", "/internal/family/accept", lang,
                                json={"code": code, "telegram_user_id": user_id, "first_name": first_name,
                                      "lang": lang})

    async def unlink(self, user_id: int, member_id: str, lang: str) -> None:
        await self._call("DELETE", f"/internal/family/{member_id}", lang, params={"telegram_user_id": user_id})

    async def help(self, user_id: int, lang: str, country_code: str = "", lat: float | None = None,
                   lon: float | None = None, message: str | None = None) -> dict:
        return await self._call("POST", "/help", lang, json={
            "telegram_user_id": user_id, "country_code": country_code, "lat": lat, "lon": lon, "message": message})
