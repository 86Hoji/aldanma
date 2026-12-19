"""Loads contracts/fixtures/*.json. Endpoints answer from these until the real engine/DB is wired in."""

import json
from functools import lru_cache
from typing import Any

from app.config import get_settings

# fixture file (without .json) → model it must validate against (list[...] = JSON array)
FIXTURE_MODELS: dict[str, tuple[str, bool]] = {
    "check_thailand_red": ("CheckResult", False),
    "check_wat_usa_red": ("CheckResult", False),
    "check_licensed_green": ("CheckResult", False),
    "help_poland": ("HelpResult", False),
    "graph_demo": ("Graph", False),
    "country_PL": ("CountryCard", False),
    "country_LT": ("CountryCard", False),
    "stats": ("Stats", False),
    "agencies_search": ("AgencySearchItem", True),
    "datasets": ("DatasetInfo", True),
    "meta": ("Meta", False),
}


@lru_cache
def load(name: str) -> Any:
    path = get_settings().fixtures_dir / f"{name}.json"
    with path.open(encoding="utf-8") as f:
        return json.load(f)
