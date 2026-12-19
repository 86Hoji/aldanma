# Static web (Hojiakbar's web/) built against the real API on the same origin, served by Caddy,
# which also proxies /api to the backend and gets HTTPS certificates itself.
# Build context: the repo root.
FROM node:22-alpine AS web
WORKDIR /app/web
COPY web/package.json web/package-lock.json ./
RUN npm ci
COPY contracts /app/contracts
COPY web ./
ARG BOT_URL=https://t.me/aldanmaa_bot
ENV VITE_API_URL=/api/v1 VITE_USE_MOCKS=false VITE_BOT_URL=$BOT_URL
RUN npm run build

FROM caddy:2-alpine
COPY backend/deploy/Caddyfile /etc/caddy/Caddyfile
COPY --from=web /app/web/dist /srv
