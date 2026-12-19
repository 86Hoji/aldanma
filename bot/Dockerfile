# Aldanma bot (long polling). Build context: the repo root.
#   docker build -f bot/Dockerfile -t aldanma-bot .
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1

WORKDIR /app/bot
COPY bot/pyproject.toml bot/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project
COPY bot/aldanma_bot ./aldanma_bot

ENV STATE_DB=/data/bot.db PATH="/app/bot/.venv/bin:$PATH"
VOLUME /data
CMD ["python", "-m", "aldanma_bot"]
