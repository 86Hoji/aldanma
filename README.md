# aldanma

- Live site: https://aldanma.vercel.app (demo data mode)
- Telegram bot: https://t.me/aldanmaa_bot (live check engine)

Aldanma checks job-abroad and Work and Travel ads against open data (licence registry, revoked licences, J-1 sponsor list) and the law (ZRU-501 art. 15).

Key numbers (from [`contracts/fixtures/evidence.json`](contracts/fixtures/evidence.json)):

- 130 real ads checked
- 41 (32%) from a middleman not in the registry or with no name
- 33 rated serious risk
- 50 licensed agencies in the registry

Team: Hojiakbar (frontend, integration), Akmal (backend, bot, data), Suraye (pitch).

- `contracts/` — API contract (`API_CONTRACT.md`) and shared JSON fixtures
- `web/` — website and Telegram Mini App (see [`web/README.md`](web/README.md))
- `backend/`, `bot/` — FastAPI backend and Telegram bot
