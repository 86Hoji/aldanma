# Aldanma — web

Website and Telegram Mini App (`/tma`) for Aldanma. Vite + React + TypeScript, Tailwind CSS,
TanStack Query, React Router, i18next (`uz` default, `ru`).

The API contract is [`../contracts/API_CONTRACT.md`](../contracts/API_CONTRACT.md).

## Run

```sh
cd web
npm install
cp .env.example .env.local   # optional, mocks are on by default
npm run dev                  # http://localhost:5173
```

Open <http://localhost:5173/dev/fixtures> (dev builds only) to see every hook's response.

| script              | what it does                                      |
| ------------------- | ------------------------------------------------- |
| `npm run dev`       | dev server                                        |
| `npm run build`     | typecheck + production build into `dist/`         |
| `npm run typecheck` | `tsc` only                                        |
| `npm run lint`      | ESLint                                            |
| `npm run format`    | Prettier                                          |
| `npm run gen:types` | generate `src/api/schema.gen.ts` from the backend |

## Mocks on / off

| variable         | default                     | meaning                                                           |
| ---------------- | --------------------------- | ----------------------------------------------------------------- |
| `VITE_USE_MOCKS` | `true`                      | answer every request from `../contracts/fixtures/*.json`          |
| `VITE_API_URL`   | `/api/v1`                   | API base including `/api/v1`, e.g. `http://localhost:8000/api/v1` |
| `VITE_BOT_URL`   | `https://t.me/aldanmaa_bot` | Telegram bot link for the "Botni ochish" buttons                  |

To use the real backend, put this in `web/.env.local` and restart `npm run dev`:

```sh
VITE_USE_MOCKS=false
VITE_API_URL=http://localhost:8000/api/v1
```

The backend must allow the dev origin (`http://localhost:5173`) in CORS.

In mock mode `POST /check` picks a fixture by keywords in the text: `thailand`/`tailand` →
`check_thailand_red`, `work and travel`/`usa`/`j-1` → `check_wat_usa_red`, anything else →
`check_licensed_green`. Fixtures are in Uzbek only, so `ru` shows uz text in mock mode.

## Generated types

When the backend is running:

```sh
VITE_API_URL=http://localhost:8000/api/v1 npm run gen:types
```

This fetches `<origin>/openapi.json` (override with `OPENAPI_URL`) and writes
`src/api/schema.gen.ts`. The hand-written `src/api/types.ts` will then be switched to re-export
from it.

## Layout

```
src/
  api/          types.ts, client.ts (one function per endpoint), mocks.ts, hooks.ts
  components/   shared, layout-agnostic blocks (site and /tma); risk.ts = the only risk colour map
  layouts/      SiteLayout (header/footer), TmaLayout (compact Mini App shell)
  pages/        route pages; pages/dev = dev-only
  i18n/         uz.json, ru.json
```

Screens use the hooks in `src/api/hooks.ts` and never check whether mocks are on.

## To do

- Telegram Mini App: the bot opens it as `/tma?check_id=chk_…`. The `/tma` route must read
  `check_id` from the query string and show that check (not built yet).
