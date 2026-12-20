"""Container start: rebuild the open-data tables from data/clean, then pre-run the demo ads and check the collected
ads (data/clean/ads.json, for /stats) if they are not in the DB yet.

Personal tables (users, trips, family, notifications) and the check cache are never touched by the seed.
"""

import logging

from app.config import get_settings
from app.db.models import Base, Check
from app.db.seed import seed
from app.db.session import get_engine, get_sessionmaker

log = logging.getLogger("aldanma.startup")


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
    Base.metadata.create_all(get_engine())
    log.info("seeded: %s", seed())
    if not get_settings().llm_api_key:
        return
    from app.engine.check_ads import main as check_ads
    from app.engine.prerun import main as prerun

    for source, run in (("demo", prerun), ("dataset", check_ads)):
        with get_sessionmaker()() as db:
            if db.query(Check).filter(Check.source == source).first() is not None:
                continue
        try:
            run()
        except Exception:  # the API must start even if the LLM is unreachable right now
            log.exception("%s pre-run failed; it will be retried on the next start", source)


if __name__ == "__main__":
    main()
