import pytest
from fastapi.testclient import TestClient

BOT_TOKEN = "123456:TEST-TOKEN"
INTERNAL_TOKEN = "internal-test"


@pytest.fixture
def client(monkeypatch):
    monkeypatch.setenv("BOT_TOKEN", BOT_TOKEN)
    monkeypatch.setenv("INTERNAL_TOKEN", INTERNAL_TOKEN)
    monkeypatch.setenv("WEB_ORIGIN", "http://localhost:5173")
    from app.config import get_settings
    from app.store import store

    get_settings.cache_clear()
    store.__init__()
    from app.main import create_app

    with TestClient(create_app()) as c:
        yield c
    get_settings.cache_clear()
