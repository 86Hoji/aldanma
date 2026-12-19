# Aldanma — backend and bot progress (Akmal)

Status on **2026-12-19**. All of this is on the branch `akmal/backend`. None of it is on `main` yet:
PR → https://github.com/86Hoji/aldanma/compare/main...akmal/backend

Tests: backend 60 passed, bot 19 passed.

## The 4 demo flows

| # | Flow | Backend | Bot |
|---|---|---|---|
| 1 | Thailand ad → red | ✅ registry miss, money outside the deposit path, tourist visa, Thailand → Myanmar warning. Cached, so it answers even if the LLM is down | ✅ |
| 2 | Work and Travel USA → red | ✅ verdict rests on "sponsor not on the State Dept J-1 list". The price alone does not decide; official fees are shown | ✅ |
| 3 | Licensed agency → green | ✅ "Jiddiy belgi topilmadi", never "safe" | ✅ |
| 4 | "I need help" from Poland | ✅ relatives notified through the bot in their own language, location forwarded and not stored; consulate + steps returned | ✅ |

Link graph: the hunt found **no real link** between an active agency and a revoked one (all terminations were at the companies' own request; repeated people were the same company re-licensed). The one real shared building is The kasb ↔ Interwork. So `/graph/demo` stays `is_demo: true` until Suraye's ads give real phone/card matches.

## Plan steps

1. ✅ **API on fixtures.** Every endpoint in the contract exists. `/openapi.json` is at the server root. Errors use `{error:{code,message}}` in uz/ru.
2. ✅ **Data.**
   - Registry: live + 24 Wayback copies, 57 licences, 50 in the registry today.
   - Q3 2026 rating (47) and revocations (9).
   - J-1 Summer Work/Travel sponsors (37).
   - Honest prices, country warnings.
   - MFA missions (40 countries).
   - Directors only as hashed keys, never names.
3. ✅ **`/check` engine.**
   - Input: text, screenshot, PDF (also scanned) or a public `t.me` post.
   - The LLM (Claude Haiku 5.5 via OpenRouter, ≈$0.0003 per screenshot) only reads the ad. The rules in `app/engine/rules.py` decide the verdict.
   - Regex fallback for text when the LLM is down.
   - Answers are cached by an input hash.
   - Alternatives are ordered only by the official rating.
4. ✅ **Personal data in the DB.** Trips, family invites/links and help all live in the DB. Notifications go through the Bot API; visa/contract reminders are sent 30/7/1 days before.
5. ✅ **Bot** [@aldanmaa_bot](https://t.me/aldanmaa_bot).
   - `/start` with uz/ru choice and the `fam_` / `chk_` deep links.
   - Check flow with a 4-part answer.
   - Buttons: send to family / Mini App / check a card / "I'm going".
   - Trip, family and help flows.
6. 🟡 **Deploy is ready but not live.**
   - Docker Compose: API + bot + web behind Caddy with automatic HTTPS (`backend/deploy/`).
   - Your `web/` builds fine with `VITE_USE_MOCKS=false VITE_API_URL=/api/v1`.
   - **Blocked on:** a server (SSH) + a domain whose DNS points to it.

## Contract changes we agreed, done on the backend

- `payment_outside_deposit` (red) replaces the fee flag.
- `contract_not_registered` (medium): a licensed agency asks money and doesn't mention a contract.
- New fact: `contract_registration`.
- Law block: ZRU-501 art. 15 as amended by ZRU-1095 (11.11.2025). The lex.uz link follows the language: uz `-3992869`, ru `3992894`.
- `risk.title` = the level label: Jiddiy xavf / Yuqori xavf / Oʻrtacha xavf / Jiddiy belgi topilmadi / Aniqlanmadi (ru: Серьёзный риск / Высокий риск / Средний риск / Серьёзных признаков нет / Не определено).
- `risk.summary` lists facts only, e.g. "Agentlik reestrda yoʻq, pul depozit va shartnomasiz shaxsiy kartaga soʻralmoqda, Tailand — Myanmaga olib ketish sxemasi."
- `trap_country` = warning.
- `embassy` can be null, with `fallback` set. `country_LT.json` validates.

## For you (Hojiakbar)

1. **Push the latest contract/fixtures to `main`.** Main still has red fixtures titled "Yuqori xavf: …" (from `5d02036`). The backend already follows your new notes.
2. **`country_LT.json` says Lithuania goes through Warsaw.** In fact, the embassy in **Riga** covers Latvia, Lithuania, Estonia and Finland ([kun.uz](https://kun.uz/en/news/2025/02/14/uzbekistans-ambassador-to-latvia-extends-mission-to-lithuania)). The backend returns `via_country: "LV"`. Myanmar, Cambodia and Laos go through the consulate in Bangkok ([MFA](https://gov.uz/en/mfa/sections/view/54966)). Countries we have no data for fall back to the Migration Agency (1282).
3. **Rating word.** The official top category is **"namunali"**; `types.ts` still says "a'lo". Bands: namunali ≥90, yaxshi 70–89, qoniqarli 50–69, qoniqarsiz ≤49.
4. **Mini App link from the bot.** The bot opens `https://DOMAIN/tma?check_id=chk_…`. Please read `check_id` there (or tell me the format you want). The bot sets the menu button to `/tma` by itself after deploy.
5. **Bot username is `aldanmaa_bot`** (two a's). `VITE_BOT_URL=https://t.me/aldanmaa_bot`; the deploy build sets it already.
6. **Bot-only endpoints** (need `X-Internal-Token`, hidden from `/openapi.json`, the web never calls them): `POST /api/v1/internal/family/accept`, `DELETE /api/v1/internal/family/{member_id}`. They were needed because the contract had no way to accept a family invite. Family links are mutual.
7. **Numbers that differ from the contract examples:** 50 agencies in the registry (not 48) and 7 revoked/terminated. `/stats` is always real counts, and demo pre-runs are not counted. Pitch wording: "in M of N ads money is asked outside the legal path (personal card / cash / no registered contract)".
8. **Deploy files are in `backend/deploy/`** because of our folder rule. If you want them (Compose, Caddyfile, `web.Dockerfile`) at the repo root, say so.

## Run the web against the real backend locally

```sh
cd backend && cp .env.example .env && uv sync && uv run python -m app.db.seed && uv run uvicorn app.main:app --port 8000
# web/.env.local:
VITE_USE_MOCKS=false
VITE_API_URL=http://localhost:8000/api/v1
```

`http://localhost:5173` is allowed by CORS by default. Personal endpoints need a real `initData`, so test them inside Telegram once deployed.

## Next

- Deploy as soon as we have a server + domain. Then send you the URLs.
- Load Suraye's 30–50 ads: complaint base, payee counts, re-run the graph hunt, real `/stats` numbers, rule fixes where a verdict is wrong.
- A backup screen recording of the 4 flows (together).
