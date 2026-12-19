"""Pre-run the demo ads so the demo works even when the LLM is down (results land in the check cache).

    uv run python -m app.engine.prerun
"""

import json

from app.config import BACKEND_DIR
from app.db.models import Check
from app.db.session import get_sessionmaker
from app.engine.inputs import AdInput
from app.services.check import run_check

DEMO_ADS = BACKEND_DIR / "data" / "demo_ads.json"


def main() -> None:
    with get_sessionmaker()() as db:
        db.query(Check).filter(Check.source == "demo").delete()  # rules may have changed: recompute
        db.commit()
        for ad in json.loads(DEMO_ADS.read_text(encoding="utf-8")):
            for lang in ("uz", "ru"):
                r = run_check(db, AdInput(text=ad["text"]), lang, "demo")
                print(f"{ad['id']:16} {lang} {r.id} {r.segment:13} {r.risk.level:7} {[f.code for f in r.flags]}")


if __name__ == "__main__":
    main()
