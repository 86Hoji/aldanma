# Deploy: one server, Docker Compose

API + bot + web on one machine, behind Caddy (automatic HTTPS). Everything is in this folder;
the build context is the repo root.

```
internet ─▶ Caddy :443 (web container) ─┬─ /api/*, /openapi.json, /docs ─▶ api:8000 (FastAPI, SQLite on a volume)
                                        └─ everything else ─▶ web/dist (SPA, Mini App at /tma)
bot (long polling) ─▶ api:8000 (X-Internal-Token)        api ─▶ Telegram Bot API (notifications, reminders)
```

## What you need

- A Linux VPS (1 vCPU / 1 GB RAM is enough) with Docker and the compose plugin, ports 80 and 443 open.
- A domain (or subdomain) whose DNS **A record** points to the server. Caddy needs it to get the certificate.
  Telegram Mini Apps only open over HTTPS.

## First start

```sh
git clone git@github.com:86Hoji/aldanma.git && cd aldanma/backend/deploy
cp .env.example .env
nano .env                      # DOMAIN, BOT_TOKEN, INTERNAL_TOKEN (openssl rand -hex 32), LLM_API_KEY
docker compose up -d --build
docker compose logs -f api     # seeded {...} → Uvicorn running
```

Check:

- `https://DOMAIN/` (site), `https://DOMAIN/tma` (Mini App), `https://DOMAIN/api/v1/meta` (`"llm": "ok"`),
  `https://DOMAIN/openapi.json`.
- In Telegram: the bot answers, and the menu button next to the input opens the Mini App. The bot sets that button
  itself on start (`MINIAPP_URL=https://DOMAIN/tma`), no BotFather step needed.

**Only one copy of the bot may poll.** Stop any local `python -m aldanma_bot` once the server runs,
otherwise Telegram returns "Conflict: terminated by other getUpdates request".

## What happens on each start

`python -m app.startup`: creates missing tables, rebuilds the open-data tables from `data/clean/` (agencies,
ratings, revocations, J-1 sponsors, prices, warnings, consulates) and pre-runs the demo ads if they are not cached yet.
Users, trips, family links, notifications and cached checks are never touched.

## Update

```sh
cd aldanma && git pull && cd backend/deploy && docker compose up -d --build
```

## Operations

| | |
|---|---|
| logs | `docker compose logs -f api bot web` |
| restart one part | `docker compose restart bot` |
| backup | `docker compose exec api python -c "import sqlite3; s=sqlite3.connect('/data/aldanma.db'); s.backup(sqlite3.connect('/data/backup.db'))"` then `docker compose cp api:/data/backup.db ./aldanma-$(date +%F).db` |
| re-run demo ads (after rule changes) | `docker compose exec api python -m app.engine.prerun` |
| reminders by hand | `docker compose exec api python -m app.services.reminders` |
| local test without a domain | in `.env`: `DOMAIN=localhost`, `SITE_ADDRESS=:80`, then open `http://localhost` |

Secrets live only in `backend/deploy/.env` on the server (gitignored). Volumes: `data` (API database),
`botdata` (language choices), `caddy_data` (certificates).
