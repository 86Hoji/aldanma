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

## Data

```sh
uv run python -m app.data.build fetch   # optional: re-download sources into data/raw/ (not in git)
uv run python -m app.data.build         # data/raw → data/clean/agencies.csv, j1_sponsors.csv
uv run python -m app.db.seed            # data/clean → the DB (backend/aldanma.db by default)
uv run python -m app.data.hunt          # graph match hunt: shared directors / phones / addresses
```

`data/clean/` is in git; every row has its source and date.

| file | source | how |
|---|---|---|
| `agencies.csv` | gov.uz/oz/migration — XBA registry, live page + 24 Wayback Machine copies (Jan 2025 → Nov 2026) | parser. Agencies that left the registry are kept (not in the registry any more). Licences of one company (re-issued, or renamed with the same e-mail + phone + address) are merged into one row, with the old numbers in `previous_licenses`. Directors only as pseudonymous keys (`dir_…`), never names |
| `ratings.csv` | Migration Agency rating, 2026 Q3 (infographic, via migrant.uz) | typed in by hand, 47 rows; category from the official bands (namunali / yaxshi / qoniqarli / qoniqarsiz) |
| `revocations.csv` | news: spot.uz, daryo.uz, zamon.uz, UzDaily, gov.uz | by hand; `kind` = terminated (licence ended, all on the company's own application so far) or suspended |
| `j1_sponsors.csv` | state.gov J-1 sponsor directory, Summer Work/Travel only | parser |
| `honest_prices.json` | ZRU-501 art. 13, State Dept, SEVIS, HRD Korea | by hand; `verified: false` marks amounts not confirmed on an official page |
| `country_warnings.json` | kun.uz | by hand |

Agency status: `active` (in the live registry), `suspended` (a suspension is in force today),
`revoked` (left the registry and a termination is on record), `not_found` (left the registry,
no reason on record).

## Test

```sh
uv run pytest
```

`tests/test_fixtures.py` loads every file in `contracts/fixtures/` into its model and checks it
serialises back to the same JSON. A new fixture must be added to `app/fixtures.py → FIXTURE_MODELS`.

## Status

Every endpoint in the contract exists and returns contract-shaped data. Agencies, graph, stats,
datasets and meta come from the DB; the rest still answers from `contracts/fixtures/` (same keyword
picking for `POST /check` as the web mocks) and keeps trips/family in memory. Next: consulates,
then the real engine behind `/check`.

| endpoint | now |
|---|---|
| `POST /check`, `GET /checks/{id}` | demo fixture by keyword (thailand → red, work and travel/usa → red, else green); validates input and file type |
| `GET /agencies`, `/agencies/{id}` | DB: real registry, fuzzy search (Latin/Cyrillic), ratings, revocations |
| `GET /graph/{id}` | DB: real links (NetworkX) |
| `GET /graph/demo` | fixture, `is_demo: true` (no real revoked↔active link exists, see hunt) |
| `GET /countries/{iso2}` | PL only |
| `POST /payee/check` | real masking; counts from demo fixtures |
| `/trips`, `/family/*`, `/help` | real auth (initData HMAC / internal token), in-memory storage, no bot delivery yet |
| `/stats`, `/datasets*`, `/meta` | DB: real counts (`ads_checked` = 0 until `/check` is real) |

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
  engine/          normalize, names (translit), fuzzy, graph; extract + rules next
  data/            parsers (registry, j1), build.py, hunt.py
  db/              SQLAlchemy models, session, seed.py
  telegram_auth.py initData validation
  fixtures.py      contract fixtures loader
  store.py         temporary in-memory storage
tests/
```
