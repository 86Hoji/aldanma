"""Container start: rebuild the open-data tables from data/clean, then pre-run the demo ads if missing.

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
    with get_sessionmaker()() as db:
        has_demo = db.query(Check).filter(Check.source == "demo").first() is not None
    if has_demo or not get_settings().llm_api_key:
        return
    try:
        from app.engine.prerun import main as prerun

        prerun()
    except Exception:  # the API must start even if the LLM is unreachable right now
        log.exception("demo pre-run failed; it will be retried on the next start")


if __name__ == "__main__":
    main()
