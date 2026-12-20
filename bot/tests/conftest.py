"""Bot tests: a fake Telegram session (records what the bot sends) and a fake backend (httpx MockTransport)."""

import datetime as dt
import json
from io import BytesIO

import httpx
import pytest
from aiogram import Bot, Dispatcher
from aiogram.client.session.base import BaseSession
from aiogram.methods import GetFile, SendMessage
from aiogram.types import Chat, File, Message, Update, User

FIXTURES = __import__("pathlib").Path(__file__).resolve().parents[2] / "contracts" / "fixtures"


class FakeSession(BaseSession):
    def __init__(self):
        super().__init__()
        self.sent: list = []

    async def make_request(self, bot, method, timeout=None):
        self.sent.append(method)
        if isinstance(method, SendMessage):
            return Message(message_id=len(self.sent), date=dt.datetime.now(), text=method.text,
                           chat=Chat(id=method.chat_id, type="private")).as_(bot)
        if isinstance(method, GetFile):
            return File(file_id=method.file_id, file_unique_id="u", file_path="photos/x.jpg", file_size=10)
        return True

    async def stream_content(self, url, headers=None, timeout=30, chunk_size=65536, raise_for_status=True):
        yield b"\xff\xd8fake-jpeg"

    async def close(self):
        pass

    def texts(self) -> list[str]:
        return [m.text for m in self.sent if isinstance(m, SendMessage)]


class FakeBackend:
    """Answers like the real API. `calls` records (method, path, params, body)."""

    def __init__(self):
        self.calls: list[tuple] = []
        self.headers: list[dict] = []
        self.family: list[dict] = []
        self.help_status = 200

    def handler(self, request: httpx.Request) -> httpx.Response:
        path = request.url.path.removeprefix("/api/v1")
        body = request.content.decode("utf-8", "replace")
        self.calls.append((request.method, path, dict(request.url.params), body))
        self.headers.append(dict(request.headers))
        lang = request.url.params.get("lang", "uz")
        if path == "/check":
            name = "check_thailand_red" if "Tailand" in body else "check_licensed_green"
            return httpx.Response(200, json=json.loads((FIXTURES / f"{name}.json").read_text()))
        if path.startswith("/checks/"):
            if path.endswith("chk_8f2a1c"):
                return httpx.Response(200, json=json.loads((FIXTURES / "check_thailand_red.json").read_text()))
            return httpx.Response(404, json={"error": {"code": "not_found", "message": "Topilmadi"}})
        if path == "/family/share":
            return httpx.Response(200, json={"sent_to": len(self.family)})
        if path == "/family/me":
            return httpx.Response(200, json={"members": self.family})
        if path == "/family/invite":
            return httpx.Response(200, json={"deep_link": "https://t.me/aldanmaa_bot?start=fam_abc",
                                             "expires_at": "2026-12-20T10:00:00Z"})
        if path == "/internal/family/accept":
            if "fam_bad" in body:
                return httpx.Response(404, json={"error": {"code": "not_found", "message": "Eskirgan havola"}})
            return httpx.Response(200, json={"owner_first_name": "Akmal", "owner_id": 1})
        if path == "/trips":
            return httpx.Response(200, json={"id": "trp_1", **json.loads(body), "status": "planned"})
        if path == "/trips/me":
            return httpx.Response(200, json=[])
        if path.startswith("/countries/") or path == "/help":
            card = json.loads((FIXTURES / "country_PL.json").read_text())
            if path == "/help":
                if self.help_status == 404 and '"country_code": ""' in body.replace('":""', '": ""'):
                    return httpx.Response(404, json={"error": {"code": "not_found", "message": "Topilmadi"}})
                return httpx.Response(200, json={"notified": len(self.family), "country": card,
                                                 "steps": ["Elchixonaga qo'ng'iroq qiling"]})
            return httpx.Response(200, json=card)
        if path == "/payee/check":
            return httpx.Response(200, json={"masked": "8600 **** **** 4417", "seen_count": 2, "risk_level": "high",
                                             "text": "2 ta e'londa uchragan"})
        return httpx.Response(404, json={"error": {"code": "not_found", "message": lang}})


@pytest.fixture
def env(monkeypatch, tmp_path):
    monkeypatch.setenv("STATE_DB", str(tmp_path / "state.db"))
    monkeypatch.setenv("BOT_TOKEN", "42:TEST")
    monkeypatch.setenv("INTERNAL_TOKEN", "internal-test")
    monkeypatch.setenv("MINIAPP_URL", "")
    from aldanma_bot import services, state
    from aldanma_bot.api import Api
    from aldanma_bot.config import get_settings

    get_settings.cache_clear()
    state._conn.cache_clear()
    backend = FakeBackend()
    fake_api = Api(base_url="http://api/api/v1", token="internal-test",
                   transport=httpx.MockTransport(backend.handler))
    monkeypatch.setattr(services, "api", lambda: fake_api)
    for mod in ("start", "check", "family", "trip", "help"):
        monkeypatch.setattr(f"aldanma_bot.handlers.{mod}.api", lambda: fake_api)
    yield backend
    get_settings.cache_clear()
    state._conn.cache_clear()


class Harness:
    def __init__(self):
        from aldanma_bot.handlers import build_router, check, family, help, start, trip

        for module in (start, family, trip, help, check):  # module routers attach once per process
            module.router._parent_router = None

        self.session = FakeSession()
        self.bot = Bot("42:TEST", session=self.session)
        self.dp = Dispatcher()
        self.dp.include_router(build_router())
        self.n = 0

    def _user(self, uid, lang_code="uz"):
        return User(id=uid, is_bot=False, first_name="Akmal", language_code=lang_code)

    async def send(self, text=None, uid=100, **extra):
        self.n += 1
        msg = Message(message_id=self.n, date=dt.datetime.now(), chat=Chat(id=uid, type="private"),
                      from_user=self._user(uid), text=text, **extra)
        await self.dp.feed_update(self.bot, Update(update_id=self.n, message=msg))

    async def press(self, data, uid=100):
        from aiogram.types import CallbackQuery

        self.n += 1
        msg = Message(message_id=1, date=dt.datetime.now(), chat=Chat(id=uid, type="private"), text="x")
        call = CallbackQuery(id=str(self.n), from_user=self._user(uid), chat_instance="c", data=data, message=msg)
        await self.dp.feed_update(self.bot, Update(update_id=self.n, callback_query=call))


@pytest.fixture
def tg(env):
    return Harness()


_ = BytesIO
