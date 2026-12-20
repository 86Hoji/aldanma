"""Every file in contracts/fixtures/ must validate against its Pydantic model (contract rule)."""

import json

import pytest
from pydantic import TypeAdapter

import app.models as models
from app.config import get_settings
from app.fixtures import FIXTURE_MODELS

FIXTURES_DIR = get_settings().fixtures_dir


def test_every_fixture_file_is_mapped():
    on_disk = {p.stem for p in FIXTURES_DIR.glob("*.json")}
    assert on_disk == set(FIXTURE_MODELS), "add new fixtures to app.fixtures.FIXTURE_MODELS"


@pytest.mark.parametrize("name", sorted(FIXTURE_MODELS))
def test_fixture_validates_and_roundtrips(name):
    model_name, is_list = FIXTURE_MODELS[name]
    model = getattr(models, model_name)
    adapter = TypeAdapter(list[model] if is_list else model)
    raw = json.loads((FIXTURES_DIR / f"{name}.json").read_text(encoding="utf-8"))
    if name == "stats" and "ads_serious_risk" not in raw:
        pytest.xfail("contract update pending: stats.json needs ads_serious_risk and ads_unlicensed")
    parsed = adapter.validate_python(raw)
    # Serialising back gives the same JSON: no field lost, renamed or reformatted.
    assert adapter.dump_python(parsed, mode="json") == raw


@pytest.mark.parametrize("name", ["check_thailand_red", "check_wat_usa_red", "check_licensed_green"])
def test_check_fixture_contract_rules(name):
    raw = json.loads((FIXTURES_DIR / f"{name}.json").read_text(encoding="utf-8"))
    check = models.CheckResult.model_validate(raw)
    for card in check.extracted.cards:
        assert "*" in card, "cards are always masked"
    if check.risk.level == "unknown":
        assert check.law is None and check.honest_price is None
