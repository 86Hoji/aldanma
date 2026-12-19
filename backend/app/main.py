import asyncio
import logging
import time
import uuid
from contextlib import asynccontextmanager

from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware

from app.api import api_router
from app.config import get_settings
from app.db.models import Base
from app.db.session import get_engine
from app.errors import install_error_handlers

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("aldanma.http")


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(get_engine())  # empty tables if not seeded yet: `python -m app.db.seed`
    task = None
    if get_settings().bot_token and get_settings().reminders:
        from app.services.reminders import loop

        task = asyncio.create_task(loop())
    yield
    if task:
        task.cancel()


def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(
        lifespan=lifespan,
        title="Aldanma API",
        version="0.1.0",
        description="Contract: contracts/API_CONTRACT.md",
        separate_input_output_schemas=False,
    )  # schema at /openapi.json (server root), docs at /docs

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.cors_origins,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.middleware("http")
    async def log_requests(request: Request, call_next):
        request_id = uuid.uuid4().hex[:8]
        start = time.perf_counter()
        response = await call_next(request)
        ms = (time.perf_counter() - start) * 1000
        check_id = getattr(request.state, "check_id", None)
        log.info(
            "%s %s %s %d %.0fms%s",
            request_id, request.method, request.url.path, response.status_code, ms,
            f" check={check_id}" if check_id else "",
        )
        response.headers["X-Request-Id"] = request_id
        return response

    install_error_handlers(app)
    app.include_router(api_router)
    return app


app = create_app()
