FROM node:24-alpine AS base
RUN apk add --no-cache bash
RUN corepack enable && corepack prepare pnpm@10.24.0 --activate
RUN npm install -g @moonrepo/cli

ENV NODE_OPTIONS="--max-old-space-size=2048"

# ── deps: install workspace dependencies with BuildKit pnpm cache ─────────────
FROM base AS deps
WORKDIR /app

# Copy entire workspace definition and code
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY tsconfig.* ./
COPY .moon/ ./.moon/
COPY packages/ ./packages/
COPY frontend/ ./frontend/
COPY backend/ ./backend/
COPY docs/ ./docs/

# Use BuildKit cache mount for pnpm virtual store so re-installs are instantaneous
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# ── builder: compile packages and SPAs ────────────────────────────────────────
FROM deps AS builder
WORKDIR /app

# Build shared libraries in dependency order
RUN moon run models:build \
    && moon run validators:build \
    && moon run utils:build

RUN pnpm --filter @pentacore/frontend install @pentacore/models @pentacore/utils @pentacore/validators
RUN moon run ui:build

# Build the SPAs sequentially to prevent memory thrashing/OOM on low-RAM VPS
RUN moon run internal:build
RUN moon run portal:build
RUN moon run user-docs:build

# ── Final nginx image ─────────────────────────────────────────────────────────
FROM nginx:alpine
COPY --from=builder /app/frontend/dist/internal/browser /var/www/internal
COPY --from=builder /app/frontend/dist/portal/browser   /var/www/portal
COPY --from=builder /app/docs/user-docs/build          /var/www/user-docs
COPY nginx/nginx.conf /etc/nginx/nginx.conf

RUN mkdir -p /var/www/certbot

EXPOSE 80 443
