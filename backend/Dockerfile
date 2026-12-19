# Aldanma API. Build context: the repo root (needs contracts/ for the demo graph and fixtures).
#   docker build -f backend/Dockerfile -t aldanma-api .
FROM python:3.12-slim

COPY --from=ghcr.io/astral-sh/uv:0.11 /uv /usr/local/bin/uv
ENV UV_COMPILE_BYTECODE=1 UV_LINK_MODE=copy PYTHONUNBUFFERED=1

WORKDIR /app/backend
COPY backend/pyproject.toml backend/uv.lock ./
RUN uv sync --frozen --no-dev --no-install-project

COPY contracts /app/contracts
COPY backend/app ./app
COPY backend/data/clean ./data/clean
COPY backend/data/demo_ads.json ./data/demo_ads.json

ENV DATABASE_URL=sqlite:////data/aldanma.db PATH="/app/backend/.venv/bin:$PATH"
VOLUME /data
EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=40s \
  CMD python -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:8000/api/v1/meta', timeout=4)"

# startup: rebuild the open-data tables from data/clean (personal data is kept), pre-run the demo ads once
CMD ["sh", "-c", "python -m app.startup && exec uvicorn app.main:app --host 0.0.0.0 --port 8000 --proxy-headers --forwarded-allow-ips='*'"]
