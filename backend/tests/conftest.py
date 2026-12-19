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
    from app.store import store

    get_settings.cache_clear()
    get_engine.cache_clear()
    store.__init__()
    from app.main import create_app

    with TestClient(create_app()) as c:
        yield c
    get_settings.cache_clear()
    get_engine.cache_clear()
