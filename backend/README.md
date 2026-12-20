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
uv run python -m app.data.build         # data/raw → data/clean/agencies.csv, j1_sponsors.csv, consulates.csv
uv run python -m app.db.seed            # data/clean → the DB (backend/aldanma.db by default)
uv run python -m app.engine.prerun      # run data/demo_ads.json through /check once (needs LLM_API_KEY)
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
| `consulates.csv` | MFA: gov.uz/oz/mfa missions list, read through the api-portal.gov.uz endpoint the page itself uses | parser; 40 countries with a mission. `kind` = embassy / consulate / other (UN missions, not shown to users) |

Agency status: `active` (in the live registry), `suspended` (a suspension is in force today),
`revoked` (left the registry and a termination is on record), `not_found` (left the registry,
no reason on record).

## Test

```sh
uv run pytest
```

`tests/test_fixtures.py` loads every file in `contracts/fixtures/` into its model and checks it
serialises back to the same JSON. A new fixture must be added to `app/fixtures.py → FIXTURE_MODELS`.

## LLM

The model only reads ads (text, screenshots, scanned PDFs) and returns facts as strict JSON.
It never decides the verdict: the rules in `app/engine/rules.py` do. When a verdict is wrong, fix a rule, not the prompt.

| `.env` | default | |
|---|---|---|
| `LLM_PROVIDER` | `openrouter` | `openrouter` / `anthropic` (official SDK) / `gemini` (OpenAI-compatible endpoint) / `local` (any OpenAI-compatible server) |
| `LLM_MODEL` | `anthropic/claude-haiku-5.5` | with `anthropic`: `claude-haiku-5-5`; on bad screenshots try a Sonnet |
| `LLM_API_KEY` | | |
| `LLM_BASE_URL` | | only to point `local` (or another provider) somewhere else |

All calls go through `app/engine/llm/` (`get_llm().extract(...)`). One retry, then: text → regex
fallback (`extract_regex`, result stored but not cached), image/PDF → `ocr_failed`. Checks are
cached by input hash in the `checks` table, so the pre-run demo ads answer even with the LLM down.
`/meta` reports the provider's live health. Cost on Haiku: about $0.0003 per screenshot.

## Status

| endpoint | now |
|---|---|
| `POST /check`, `GET /checks/{id}` | engine: text / image / PDF / public Telegram post → LLM extraction → segment → registry, rating, J-1, complaint ads, graph → rules → verdict. Fixture ids (`chk_8f2a1c`…) still resolve |
| `GET /agencies`, `/agencies/{id}` | DB: real registry, fuzzy search (Latin/Cyrillic), ratings, revocations |
| `GET /graph/{id}` | DB: real links (NetworkX) |
| `GET /graph/demo` | fixture, `is_demo: true` (no real revoked↔active link exists, see hunt) |
| `GET /countries/{iso2}` | DB: MFA embassy / consulate, hotline 1282, rules, warnings; 404 for countries without a mission |
| `POST /payee/check` | DB: complaint ads (`ads` table; empty until the collected ads are loaded) |
| `/trips`, `/family/*`, `/help` | DB (`users`, `trips`, `family_invites`, `family_links`); share and help are delivered to relatives through the Bot API, each in their own language; `/help` uses the MFA data and defaults to the current trip's country |
| `/stats`, `/datasets*`, `/meta` | DB: real counts (demo pre-runs are not counted). `ads_asking_money` counts checks that ask for money before departure. Pitch wording: "in M of N ads money is asked outside the legal path (personal card / cash / no registered contract)", never "the law bans it" |

Rule weights (`app/engine/rules.py`): `not_in_registry`, `license_revoked`, `fee_for_placement`,
`personal_card`, `eps_paid_selection`, `sponsor_not_listed` (named sponsor) = red; missing agency
name / sponsor, `linked_to_revoked`, `price_above_official` (EPS only), `payee_in_complaints`,
`tourist_visa`, `no_contract` = high; `low_rating`, `time_pressure`, `free_ticket` = medium;
`trap_country` = warning. Verdict: any red or two high → red; one high → high; medium → medium;
else green ("no serious signs found", never "safe").
`risk.title` is the level's label (red "Jiddiy xavf" / "Серьёзный риск", high "Yuqori xavf" / "Высокий риск",
medium "Oʻrtacha xavf" / "Средний риск", green "Jiddiy belgi topilmadi" / "Серьёзных признаков нет",
unknown "Aniqlanmadi" / "Не определено"); `risk.summary` lists the two most serious signs plus the country scheme,
built from `rules.SHORT`.

## Auth for personal endpoints

- Mini App: `X-Telegram-Init-Data: <initData>`, validated with `BOT_TOKEN`, max age `INIT_DATA_MAX_AGE`.
- Bot: `X-Internal-Token: <INTERNAL_TOKEN>` plus `telegram_user_id` in the JSON body
  (on `GET /trips/me` and `GET /family/me`: as a `?telegram_user_id=` query parameter).

## Collected ads and /stats

`data/clean/ads.json`: 130 real ads from 5 public Telegram channels (Hojiakbar). `is_complaint` comes from the file:
only channels without a licence feed the complaint base (payee counts). `uv run python -m app.engine.check_ads` runs
all of them through the engine (source `dataset`, ≈ $0.03 with Haiku) so `/stats` counts real checks; the container
does it on first start. An ad that is itself in the base is not counted as "seen in another ad".

Rules that came out of this run:
- a program of the state Migration Agency (`agency_role` = state, or the ad names the agency) is not judged as an
  unlicensed private agency; the registry fact asks the reader to confirm it via @migratsiyaagentligi or 1282;
- a foreign employer hiring directly (`agency_role` = employer) needs no Uzbek licence;
- in both cases payment to a card, in cash or crypto stays red.

## Deploy

One server with Docker Compose (API + bot + web behind Caddy with automatic HTTPS): see [`deploy/README.md`](deploy/README.md).

## Bot-only endpoints

Not in the public contract and hidden from `/openapi.json`; need `X-Internal-Token`.

- `POST /api/v1/internal/family/accept` `{code, telegram_user_id, first_name, lang}`: the relative opened
  `t.me/<bot>?start=fam_XXXX`. Links both ways (each side hears about the other); the invite works once, for 24 h.
  404 when expired or used, 400 for one's own invite. The inviter gets a "linked" message.
- `DELETE /api/v1/internal/family/{member_id}?telegram_user_id=`: unlink, both directions.

## Notifications and reminders

`app/services/notify.py` calls the Telegram Bot API directly (`BOT_TOKEN`), so `POST /help` returns how many
relatives were really reached (`notified`) and `/family/share` how many got the check (`sent_to`). Every attempt
is logged in `notifications` (`sent` / `failed` / `skipped` without a token). A help location is forwarded with
`sendLocation` and never stored or logged.

Trip reminders (visa expiry, contract end; 30 / 7 / 1 days before) run hourly inside the API process when
`BOT_TOKEN` is set (`REMINDERS=false` turns them off), once per date thanks to a dedup key. By hand:
`uv run python -m app.services.reminders`. A trip shows `returned` once its contract end date has passed.

Personal data kept: Telegram id, first name, language, trips, family links. Nothing else.

## Layout

```
app/
  main.py          app factory: CORS, request logging (X-Request-Id), error handlers
  config.py        settings from .env
  errors.py        ApiError + contract error shape, uz/ru messages
  models/          Pydantic = contract
  api/             one router per contract section; deps.py = lang + auth
  engine/          llm/ (provider layer), inputs, extract, segment, rules, graph, fuzzy, names, normalize
  services/        check pipeline, countries, payee, personal (trips, family, help), notify, reminders, data_as_of
  data/            parsers (registry, j1, consulates), countries.py, build.py, hunt.py
  db/              SQLAlchemy models, session, seed.py
  telegram_auth.py initData validation
  fixtures.py      contract fixtures loader
tests/
```
