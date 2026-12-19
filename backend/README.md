# Aldanma — backend

FastAPI implementation of [`../contracts/API_CONTRACT.md`](../contracts/API_CONTRACT.md).
Pydantic models in `app/models/` are the source of truth for `/openapi.json`.

## Run

```sh
cd backend
cp .env.example .env        # fill BOT_TOKEN, INTERNAL_TOKEN, LLM_API_KEY
uv sync
uv run uvicorn app.main:app --reload --port 8000
```

- API: `http://localhost:8000/api/v1`
- OpenAPI schema: `http://localhost:8000/openapi.json` (server root), docs at `/docs`
- Web against the real backend: in `web/.env.local` set `VITE_USE_MOCKS=false`,
  `VITE_API_URL=http://localhost:8000/api/v1`. `http://localhost:5173` is allowed by CORS by default (`WEB_ORIGIN`).

## Test

```sh
uv run pytest
```

`tests/test_fixtures.py` loads every file in `contracts/fixtures/` into its model and checks it
serialises back to the same JSON. A new fixture must be added to `app/fixtures.py → FIXTURE_MODELS`.

## Status

Every endpoint in the contract exists and returns contract-shaped data. Right now they answer from
`contracts/fixtures/` (same keyword picking for `POST /check` as the web mocks) and keep trips/family
in memory. Next: data layer + DB, then the real engine behind `/check`.

| endpoint | now |
|---|---|
| `POST /check`, `GET /checks/{id}` | demo fixture by keyword (thailand → red, work and travel/usa → red, else green); validates input and file type |
| `GET /agencies`, `/agencies/{id}` | fixture list |
| `GET /graph/demo`, `/graph/{id}` | demo graph |
| `GET /countries/{iso2}` | PL only |
| `POST /payee/check` | real masking; counts from demo fixtures |
| `/trips`, `/family/*`, `/help` | real auth (initData HMAC / internal token), in-memory storage, no bot delivery yet |
| `/stats`, `/datasets*`, `/meta` | fixtures |

## Auth for personal endpoints

- Mini App: `X-Telegram-Init-Data: <initData>`, validated with `BOT_TOKEN`, max age `INIT_DATA_MAX_AGE`.
- Bot: `X-Internal-Token: <INTERNAL_TOKEN>` plus `telegram_user_id` in the JSON body
  (on `GET /trips/me` and `GET /family/me`: as a `?telegram_user_id=` query parameter).

## Layout

```
app/
  main.py          app factory: CORS, request logging (X-Request-Id), error handlers
  config.py        settings from .env
  errors.py        ApiError + contract error shape, uz/ru messages
  models/          Pydantic = contract
  api/             one router per contract section; deps.py = lang + auth
  engine/          normalize.py (phones/cards); extract, rules, graph… next
  telegram_auth.py initData validation
  fixtures.py      contract fixtures loader
  store.py         temporary in-memory storage
tests/
```
