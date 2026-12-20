# Aldanma — API Contract (backend ↔ frontend)

Lives in the repo as `contracts/API_CONTRACT.md` (fixtures in `contracts/fixtures/`). This file is the single agreement between Akmal (backend, bot, Mini App setup) and Hojiakbar (web, Mini App UI, integration). Both sides build against it in parallel. Any change to a field, endpoint or enum is made in this file first, in a PR both people approve.

## Product in one line
Aldanma checks a job-abroad / Work and Travel ad (text, screenshot, link) against open data and the law, returns a risk verdict with reasons and a legal alternative, and stays with the person after departure (country card, "I need help" button, family shield).

## Clients
- **Telegram bot** (aiogram) — calls the API like any other client.
- **Website** (React + Vite) — landing, web check, link graph screen, open data / API page.
- **Telegram Mini App** — the same React app on the `/tma` route, opened from the bot menu button.

## General rules
- Base URL: `/api/v1`. Frontend reads it from `VITE_API_URL`.
- JSON, `snake_case`, dates in ISO 8601 (`2026-12-19`), money as `{ "amount": 1500, "currency": "USD" }`.
- Language: every request may send `lang` = `uz` (Latin, default) or `ru` — as a query parameter `?lang=` on GET and JSON requests, as a form field on `POST /check`. All human-readable text in responses comes already in that language. The frontend never builds verdict text itself.
- Risk colours are chosen by the frontend from `risk.level`. The backend never sends colours.
- Source of truth for shapes: the backend's Pydantic models. FastAPI exposes `/openapi.json`; the frontend generates TypeScript types from it (`openapi-typescript`). Fixtures in `contracts/fixtures/` must validate against these models (a backend test checks this).
- CORS: allow the web origin and the Mini App origin.
- Errors always look like:
```json
{ "error": { "code": "unsupported_input", "message": "Human readable text in lang" } }
```
Codes: `bad_request`, `unsupported_input`, `ocr_failed`, `llm_failed`, `not_found`, `unauthorized`, `rate_limited`, `internal`. (The frontend also has a client-only `network_error` for requests that never reach the server; the backend never sends it.)

## Auth
- `POST /check`, `GET /agencies*`, `GET /graph*`, `GET /countries/*`, `GET /stats`, `GET /datasets*`, `GET /meta` — public, no auth.
- Everything about a person (`/trips`, `/family`, `/help`) needs the header `X-Telegram-Init-Data: <initData>` from the Mini App. The backend validates it with the bot token (HMAC, standard Telegram WebApp check) and takes `telegram_user_id` from it. The bot calls these endpoints with an internal header `X-Internal-Token` plus `telegram_user_id` in the body.

## Enums
```
segment:      labor_agency | korea_eps | wat_usa | wat_europe | unknown
risk.level:   red | high | medium | green | unknown
  labels (uz / ru): red "Jiddiy xavf" / "Серьёзный риск"; high "Yuqori xavf" / "Высокий риск"; medium "Oʻrtacha xavf" / "Средний риск"; green "Jiddiy belgi topilmadi" / "Серьёзных признаков нет"; unknown "Aniqlanmadi" / "Не определено". risk.title starts with this label.
flag.weight:  red | high | medium | warning
fact.status:  ok | bad | missing | unknown
agency.status: active | suspended | revoked | not_found
graph node.type: agency | phone | card | address | director | ad
graph edge.type: same_director | same_phone | same_address | same_card | mentioned_in
source (client): bot | web | miniapp
alternative.type: agency | program | sponsor
payee.type:     card | phone
payment_method: personal_card | company_account | cash | crypto | unknown
visa_type:      work | tourist | student | j1 | e9 | unknown
meta.llm / meta.ocr: ok | degraded | down
```
Open strings (not strict enums; known values listed so both sides use the same spelling):
- `rating`: official wording from the quarterly rating, e.g. `namunali` (score ≥ 90), `yaxshi` (70–89), `qoniqarli` (50–69), `qoniqarsiz` (≤ 49)
- `fact.key`: `registry`, `license`, `rating`, `company_age`, `sponsor_list`, `payee`, `contract_registration`
- `flag.code`: `payment_outside_deposit`, `contract_not_registered`, `not_in_registry`, `license_revoked`, `eps_paid_selection`, `sponsor_not_listed`, `linked_to_revoked`, `price_above_official`, `payee_in_complaints`, `tourist_visa`, `no_contract`, `low_rating`, `young_company`, `time_pressure`, `free_ticket`, `personal_card`, `trap_country`

## Endpoints

### POST /check — the main one
`multipart/form-data`:
| field | type | required |
|---|---|---|
| text | string | one of text / file / url |
| file | image (jpg, png, webp) or pdf | one of text / file / url |
| url | string | one of text / file / url |
| lang | `uz` / `ru` | no, default `uz` |
| source | `bot` / `web` / `miniapp` | yes |

Response `200` — `CheckResult`:
```json
{
  "id": "chk_8f2a1c",
  "created_at": "2026-12-19T17:05:00+05:00",
  "segment": "labor_agency",
  "country": { "code": "TH", "name": "Tailand" },
  "risk": {
    "level": "red",
    "title": "Jiddiy xavf: firibgarlik belgilari bor",
    "summary": "Agentlik reestrda yoʻq, pul depozit va shartnomasiz shaxsiy kartaga soʻralmoqda, Tailand — Myanmaga olib ketish sxemasi."
  },
  "extracted": {
    "agency_name": "Global Work Group",
    "phones": ["+998901234567"],
    "cards": ["8600 **** **** 4417"],
    "amount": { "amount": 1500, "currency": "USD" },
    "payment_method": "personal_card",
    "visa_type": "tourist",
    "sponsor": null
  },
  "facts": [
    {
      "key": "registry",
      "status": "bad",
      "text": "Agentlik litsenziyalangan agentliklar reestrida topilmadi",
      "source": { "title": "Reestr — migration.gov.uz", "url": "https://..." },
      "as_of": "2026-12-18"
    }
  ],
  "law": {
    "applies": true,
    "article": "ZRU-501, 15-modda (ZRU-1095, 11.11.2025 tahririda)",
    "text": "Agentlik pulni faqat \"Xorijda ish\" tizimida roʻyxatdan oʻtgan yozma shartnoma asosida olishi mumkin. Pul bankdagi maxsus depozitga tushadi va agentlikka faqat shartnoma bajarilgandan keyin oʻtadi. Shaxsiy kartaga yoki naqd toʻlov — qonundan tashqari.",
    "source": { "title": "lex.uz", "url": "https://lex.uz/..." }
  },
  "honest_price": {
    "text": "Faqat shartnoma boʻyicha, bankdagi maxsus depozit orqali — agentlikka ishga joylashgandan keyin oʻtadi",
    "items": [],
    "asked": { "amount": 1500, "currency": "USD" },
    "source": { "title": "ZRU-501", "url": "https://lex.uz/..." }
  },
  "flags": [
    { "code": "payment_outside_deposit", "weight": "red", "text": "Toʻlov shaxsiy kartaga, depozit va shartnomasiz soʻralmoqda", "source": { "title": "ZRU-501, 15-modda", "url": "https://lex.uz/docs/3992894" } },
    { "code": "free_ticket", "weight": "medium", "text": "\"Bilet bepul\" — ko'p uchraydigan qopqon", "source": null }
  ],
  "country_warning": {
    "text": "Tailanddagi \"ish\" e'lonlari orqali odamlarni Myanmadagi skam-markazlarga olib ketish holatlari bor",
    "source": { "title": "kun.uz", "url": "https://..." }
  },
  "alternatives": [
    { "type": "agency", "id": "ag_12", "name": "...", "rating": "namunali", "phone": "+998...", "url": null },
    { "type": "program", "id": null, "name": "Migratsiya agentligi vakansiyalari", "rating": null, "phone": "1282", "url": "https://..." }
  ],
  "payee": { "seen_count": 2, "text": "Bu karta raqami yana 2 ta e'londa uchragan" },
  "graph": { "...": "same shape as GET /graph, or null if no links" },
  "help": { "hotline": "1282", "mrc_url": "https://..." },
  "data_as_of": "2026-12-18",
  "disclaimer": "Yashil = jiddiy firibgarlik belgilari topilmadi, \"xavfsiz\" degani emas."
}
```
Rules the frontend relies on:
- `facts`, `flags`, `alternatives` are arrays, can be empty, never null.
- Can be null: `country`, `country_warning`, `graph`, `payee`, `law`, `honest_price`, and inside `extracted`: `agency_name`, `amount`, `payment_method`, `visa_type`, `sponsor`; `honest_price.asked`.
- `law` is null when the law does not apply (e.g. Work and Travel). When `law` is present, `applies` is always `true`.
- When `risk.level = unknown`, `law` and `honest_price` are null.
- `extracted.sponsor` is a string (sponsor name as written in the ad).
- Law basis (ZRU-501 as amended by ZRU-1095 of 11.11.2025): a licensed agency MAY charge the job seeker, but only under a written contract registered in the "Xorijda ish" system, paid into a special bank deposit and released to the agency after the contract is fulfilled. So the red signal is payment outside that path (personal card, cash, prepayment without a registered contract) or an unlicensed agency — not the fact of a fee itself.
- Price comparison drives the verdict only for Korea EPS (fixed $28). For Work and Travel the red signal is a sponsor missing from the State Dept J-1 list; program fees above government fees are normal.
- `honest_price.items` can be empty when the price is "per contract" (labor migration, Work and Travel Europe).
- `cards` are always masked by the backend. Director names are never returned anywhere.
- `risk.level = unknown` when the text is not about work/travel abroad — then `risk.summary` explains that.

### GET /checks/{id}
Returns the same `CheckResult` (for share links and for the bot "open in Mini App" button).

### GET /agencies?q=&limit=10
Fuzzy search (Latin/Cyrillic, MChJ/OOO/ООО ignored).
```json
[
  { "id": "ag_12", "name": "...", "license_no": "...", "status": "active", "rating": "namunali",
    "address": "...", "phone": "+998...", "countries": ["DE","PL"], "match_score": 0.93 }
]
```

### GET /agencies/{id}
One agency (same fields as search, without `match_score`) + `revocations: [{ "date": "...", "reason": "...", "source": {...} }]`.

### GET /graph/{agency_id} and GET /graph/demo
```json
{
  "is_demo": false,
  "nodes": [
    { "id": "ag_12", "type": "agency", "label": "Agency A", "status": "active" },
    { "id": "ag_31", "type": "agency", "label": "Agency B", "status": "revoked" },
    { "id": "dir_7", "type": "director", "label": "Bir xil direktor", "status": null },
    { "id": "ph_3", "type": "phone", "label": "+998 90 *** ** 67", "status": null }
  ],
  "edges": [
    { "source": "ag_12", "target": "dir_7", "type": "same_director" },
    { "source": "ag_31", "target": "dir_7", "type": "same_director" }
  ],
  "explanation": "Bu agentlikning direktori litsenziyasi qaytarib olingan agentlik bilan bir xil — aniqlang."
}
```
If `is_demo` is true, the UI must show the label "Demonstratsion misol".

### GET /countries/{iso2}
```json
{
  "code": "PL", "name": "Polsha",
  "embassy": { "name": "...", "address": "...", "phone": "...", "url": "..." },
  "fallback": null,
  "consular_district": ["PL"],
  "hotline": "1282",
  "mrc": { "name": "Migrant Resource Centre", "url": "..." },
  "rules": ["Pasportingizni hech kimga bermang", "Ish haqi — shartnoma bo'yicha"],
  "warnings": []
}
```
`rules` and `warnings` are `string[]`. `embassy` is null for countries with no Uzbek mission; then `fallback` = `{ "text": "...", "via_country": "LV", "phone": "...", "url": "..." }` (the mission whose consular district covers the country, otherwise the MFA hotline), else `fallback` is null.

### POST /payee/check
```json
{ "value": "8600123412344417", "type": "card" }
```
→ `{ "masked": "8600 **** **** 4417", "seen_count": 2, "risk_level": "high", "text": "..." }`

### Trips (auth)
- `POST /trips` — `{ "country_code": "PL", "segment": "labor_agency", "check_id": "chk_...", "visa_expires_on": "2027-03-01", "contract_ends_on": "2027-06-01" }` → `Trip`
- `GET /trips/me` → `[Trip]`
- `check_id` is optional.
- `Trip` = `{ "id", "country_code", "segment", "check_id", "visa_expires_on", "contract_ends_on", "status": "planned|abroad|returned" }`

### Family shield (auth)
- `POST /family/invite` → `{ "deep_link": "https://t.me/aldanmaa_bot?start=fam_XXXX", "expires_at": "..." }`
- `GET /family/me` → `{ "members": [{ "id", "first_name", "linked_at" }] }`
- `POST /family/share` — `{ "check_id": "chk_..." }` → sends the verdict to all linked members through the bot → `{ "sent_to": 2 }`

### Internal (bot only)
- `POST /api/v1/internal/family/accept` and `DELETE /api/v1/internal/family/{member_id}`: called only by the bot with `X-Internal-Token`. Hidden from `/openapi.json`; the web never calls them.

### Help (auth)
`POST /help` — `{ "country_code": "PL", "lat": null, "lon": null, "message": null }`
→ `{ "notified": 2, "country": { ...GET /countries shape }, "steps": ["...", "..."] }`
The backend sends the family notification through the bot. Location only if the user pressed "share location".

### GET /stats (landing numbers)
```json
{ "ads_checked": 130, "ads_asking_money": 6, "ads_serious_risk": 34, "ads_unlicensed": 57, "agencies_in_registry": 50, "revoked_licenses": 7, "data_as_of": "2026-12-18" }
```
- `ads_serious_risk`: non-demo checks whose `risk.level` is `red`.
- `ads_unlicensed`: checks whose agency is not in the registry or that name no agency.
Numbers are real counts from the DB, never hardcoded.

### GET /datasets and GET /datasets/{name}?format=json|csv
```json
[
  { "name": "agencies", "title": "Litsenziyalangan agentliklar", "rows": 50, "updated_at": "2026-12-18",
    "formats": ["json","csv"], "url": "/api/v1/datasets/agencies" }
]
```
`url` is relative to the API host. Datasets: `agencies` (without director names), `revocations`, `ratings`, `consulates`, `honest_prices`, `j1_sponsors`.

### GET /evidence — PROPOSAL, for Akmal (not implemented in the backend yet)
What the engine says about the collected ads (`data/clean/ads.json`), for the landing's "We checked real ads"
section and `/method`. The web reads `contracts/fixtures/evidence.json` in mock mode.

The fixture is built by `scripts/build_evidence.py`, which seeds a throwaway SQLite from `data/clean/` and runs
every ad through `app.services.check.build_result` (LLM extraction when `LLM_API_KEY` is set, plus the regex
fallback for comparison; regex only otherwise). Simplest backend: serve that file as is (it is language-free);
better: run the same script after every re-seed and cache its output. No personal data: phones keep only the last
2 digits, cards the first 4 + last 4, agencies outside the registry and the state agency are masked, and their
ads carry no `source_url`.

Shape (abridged; full types in `web/src/api/types.ts`, `Evidence`):
```json
{
  "generated_at": "2026-12-20", "data_as_of": "2026-12-19",
  "extraction": { "path": "llm", "model": "anthropic/claude-haiku-5.5", "llm_ads": 130, "regex_ads": 0 },
  "totals": { "ads_checked": 130, "channels": 5, "date_from": "2026-06-01", "date_to": "2026-12-19",
              "agencies_named": 5, "agencies_in_registry": 2, "agencies_state": 1, "agencies_not_found": 2,
              "ads_without_agency": 5, "ads_unlicensed": 41, "...": 0 },
  "verdicts": { "red": 0, "high": 0, "medium": 0, "green": 0, "unknown": 0 },
  "flags": [ { "code": "not_in_registry", "weight": "red", "count": 0 } ],
  "channels": [ { "channel": "@interworkuz", "masked": false, "kind": "licensed", "ads": 37,
                  "red": 0, "high": 0, "medium": 0, "green": 0, "unknown": 0, "red_high_share": 0.0 } ],
  "shared": [ { "kind": "phone", "masked": "+998 •• ••• •• 11", "ads": 6, "channels": ["@MIGRATSIYA_UZBEKISTAN"],
                "agency": { "name": "EURO_G•••••", "status": "not_found", "masked": true }, "agencies": 1,
                "levels": { "red": 5 } } ],
  "samples": [ { "id": "ad_…", "excerpt": "…", "channel": "@…", "date": "2026-12-16", "verdict": "red",
                 "flags": [ { "code": "…", "weight": "red" } ], "agency": null, "source_url": null } ],
  "hero": { "id": "ad_…", "text": "…", "notes": [ { "key": "phone", "start": 399, "end": 416, "other_ads": 5 } ] },
  "model": { "coverage": [ { "field": "agency_name", "ads": 0, "share": 0.0 } ], "regex_coverage": null,
             "agency_recall": { "labelled": 125, "matched": 0, "share": 0.0 }, "phone_recall": { "...": 0 },
             "agreement": { "ads": 130, "same_level": 0, "share": 0.0, "regex_levels": {}, "pairs": [] },
             "fp_fixes": { "commit": "65134d7", "fixes": ["state_program", "foreign_employer", "self_match"] },
             "limitations": [ { "key": "price_missing", "ads": 75, "of": 130 } ] },
  "rules": [ { "code": "not_in_registry", "weights": ["red", "high"], "source": { "title": "…", "url": "…" } } ]
}
```
- `agreement` is null when no LLM run was possible; `regex_coverage` likewise.
- `agency.status`: `registry` | `state` | `not_found` | `left_registry` — from the agency name labelled in
  `ads.json`, matched with `app.engine.fuzzy.best_match` against `agencies.csv`.
- `rules` is `app.engine.rules.RULES` (code, weights, source), so `/method` cannot drift from the engine.
- Backend to-do: `tests/test_fixtures.py::test_every_fixture_file_is_mapped` fails until `evidence` is added to
  `app.fixtures.FIXTURE_MODELS` (with an `Evidence` model, or skipped there). Separately, and older than this
  proposal, `test_fixture_validates_and_roundtrips[stats]` fails because `Stats` lacks `ads_serious_risk` and
  `ads_unlicensed`.

### GET /meta
`{ "version": "0.1.0", "data_as_of": "2026-12-18", "llm": "ok", "ocr": "ok" }` — the frontend shows "data as of" from here.

### OpenAPI
FastAPI serves the schema at the server root: `/openapi.json` (not under `/api/v1`).

## Fixtures (commit these first)
`contracts/fixtures/`:
- `check_thailand_red.json` — demo step 1 (with `graph`, `payee.seen_count = 2`)
- `check_wat_usa_red.json` — demo step 2 (sponsor not in State Dept list, honest price ≈ $470)
- `check_licensed_green.json` — demo step 3
- `help_poland.json` — demo step 4 (`POST /help` response)
- `graph_demo.json`, `country_PL.json`, `country_LT.json` (embassy null + fallback), `stats.json`, `agencies_search.json`, `datasets.json`, `meta.json`

The frontend runs on these with `VITE_USE_MOCKS=true` until the real endpoints are live. When the backend is up, the same screens must work with mocks off without UI changes.

## Demo safety (shared)
- `POST /check` caches results by a hash of the input. The 4 demo ads are pre-run, so on stage they answer from cache.
- `GET /graph/demo` always works even if the DB is empty.
