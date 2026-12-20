"""Run every ad of data/clean/ads.json through /check (uz), so /stats shows real counts.

    uv run python -m app.engine.check_ads

Results land in the check cache with source "dataset". Earlier dataset results are recomputed (rules may have
changed), so a run costs one LLM call per ad: about $0.03 for 130 text ads with Haiku.
Prints the pitch numbers: N ads checked, M asking money outside the legal path.
"""

import json
from collections import Counter

from app.config import BACKEND_DIR
from app.db.models import Check
from app.db.session import get_sessionmaker
from app.engine.inputs import AdInput
from app.services.check import run_check

ADS = BACKEND_DIR / "data" / "clean" / "ads.json"
# money outside the legal path: personal card / cash / crypto, or no licence / registered contract
OUTSIDE = {"payment_outside_deposit", "personal_card", "eps_paid_selection"}


def main() -> None:
    ads = json.loads(ADS.read_text(encoding="utf-8"))
    levels: Counter[str] = Counter()
    outside = 0
    with get_sessionmaker()() as db:
        db.query(Check).filter(Check.source == "dataset").delete()
        db.commit()
        for i, ad in enumerate(ads, 1):
            r = run_check(db, AdInput(text=ad["text"]), "uz", "dataset")
            codes = {f.code for f in r.flags}
            levels[r.risk.level] += 1
            outside += bool(codes & OUTSIDE)
            print(f"{i:3}/{len(ads)} {ad['id']:34} {r.segment:13} {r.risk.level:7} {sorted(codes)}", flush=True)
        asking = db.query(Check).filter(Check.source == "dataset", Check.asks_money.is_(True)).count()
    print(f"\nlevels: {dict(levels)}")
    print(f"checked {len(ads)}, asking money {asking}, outside the legal path {outside}")


if __name__ == "__main__":
    main()
