# Aldanma — Telegram bot

aiogram 3, long polling. The bot is a thin client: everything goes through the backend API with
`X-Internal-Token` + `telegram_user_id`. It keeps only each user's chosen language (`bot.db`, sqlite).

## Run

```sh
cd backend && uv run uvicorn app.main:app --port 8000      # the API first
cd bot
cp .env.example .env        # BOT_TOKEN (same bot as backend/.env), API_URL, INTERNAL_TOKEN (same as backend)
uv sync
uv run python -m aldanma_bot
```

On start the bot sets its commands and description (uz default, ru for Russian clients) and drops any webhook.
Bot: [@aldanmaa_bot](https://t.me/aldanmaa_bot).

## What it does

| | |
|---|---|
| `/start` | language choice on the first visit, then intro + menu. Deep links: `fam_XXXX` → family link (`POST /internal/family/accept`), `chk_XXXX` → open a check |
| any text, screenshot, PDF, forwarded post | `POST /check` → one answer in four parts (facts; law and honest price; risk signs and country warning; legal alternatives) + link graph explanation. An album is checked once. A message that is only a `t.me` link goes as `url` |
| buttons under a check | send to family (`/family/share`), open in Mini App (only when `MINIAPP_URL` is https), check a card / phone (`/payee/check`), "I'm going" (trip flow, prefilled from the check) |
| ✈️ Trip | country → visa end → contract end → `POST /trips` → country card with consulate and rules. Reminders are sent by the backend |
| 👨‍👩‍👧 Family | members, invite link (with a share button), unlink |
| 🆘 Help (`/help_me`) | location only through the explicit "send location" button → `POST /help` (country from the current trip, otherwise asked) → how many relatives were reached, consulate contacts, steps |
| 🌐 Language, `/cancel` | |

All texts (uz Latin + ru) are in `aldanma_bot/locales.py`.

## Test

```sh
uv run pytest
```

The tests run real updates through the dispatcher against a fake Telegram session and a fake backend
(`httpx.MockTransport`, answers built from `contracts/fixtures/`).
