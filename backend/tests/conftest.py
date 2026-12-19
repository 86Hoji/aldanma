from datetime import date

import pytest
from fastapi.testclient import TestClient

BOT_TOKEN = "123456:TEST-TOKEN"
INTERNAL_TOKEN = "internal-test"
TODAY = date(2026, 12, 19)


@pytest.fixture(scope="session")
def seeded_db(tmp_path_factory):
    """A SQLite DB seeded from data/clean/ once per test run."""
    path = tmp_path_factory.mktemp("db") / "test.db"
    url = f"sqlite:///{path}"
    from app.db.seed import seed
    from app.db.session import get_engine

    seed(get_engine(url), today=TODAY)
    return url


@pytest.fixture
def client(monkeypatch, seeded_db):
    monkeypatch.setenv("BOT_TOKEN", BOT_TOKEN)
    monkeypatch.setenv("INTERNAL_TOKEN", INTERNAL_TOKEN)
    monkeypatch.setenv("WEB_ORIGIN", "http://localhost:5173")
    monkeypatch.setenv("DATABASE_URL", seeded_db)
    monkeypatch.setenv("LLM_API_KEY", "test-key")
    from app.config import get_settings
    from app.db.session import get_engine

    get_settings.cache_clear()
    get_engine.cache_clear()
    from app.main import create_app

    with TestClient(create_app()) as c:
        yield c
    get_settings.cache_clear()
    get_engine.cache_clear()


class FakeLLM:
    """Stands in for the provider in tests: no network. Reads text with the regex extractor and lets a
    test override the answer via `responses` (keyword in the ad → dict)."""

    name = "fake"

    def __init__(self):
        self.responses: dict[str, dict] = {}
        self.calls = 0
        self.fail = False

    def extract(self, system, text, images, schema, schema_name):
        from app.engine.llm import LLMError
        from app.engine.extract import extract_regex

        self.calls += 1
        if self.fail:
            raise LLMError("fake: down")
        for key, answer in self.responses.items():
            if key in text:
                return {**_regex_dict(extract_regex(text)), **answer}
        if images:
            return {**_regex_dict(extract_regex("")), "ad_text": "Tailandga ish, bilet bepul", "country_code": "TH",
                    "is_about_work_abroad": True, "segment": "labor_agency"}
        return _regex_dict(extract_regex(text))


def _regex_dict(ex):
    d = ex.model_dump()
    d.pop("source")
    return d


@pytest.fixture(autouse=True)
def fake_llm(monkeypatch):
    fake = FakeLLM()
    monkeypatch.setattr("app.engine.extract.get_llm", lambda: fake)
    return fake


@pytest.fixture(autouse=True)
def telegram(monkeypatch):
    """Captures what the backend would send through the Bot API."""
    sent: list[tuple[str, dict]] = []

    def fake(method, payload):
        if payload.get("chat_id") == 666:
            raise RuntimeError("Forbidden: bot was blocked by the user")
        sent.append((method, payload))
        return {}

    monkeypatch.setattr("app.services.notify.sender", fake)
    return sent
