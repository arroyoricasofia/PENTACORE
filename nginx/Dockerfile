FROM node:24-alpine AS base
RUN apk add --no-cache bash
RUN corepack enable && corepack prepare pnpm@10.24.0 --activate
RUN npm install -g @moonrepo/cli

# ── deps: install the full monorepo so workspace:* links resolve ──────────────
FROM base AS deps
WORKDIR /app

# Bring in everything pnpm needs to understand the workspace graph
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY tsconfig.* ./
COPY .moon/ ./.moon/
COPY packages/ ./packages/
COPY frontend/ ./frontend/
COPY backend/ ./backend/
COPY docs/ ./docs/

# 1. Install ALL workspace dependencies (resolves workspace:* symlinks)
RUN pnpm install --frozen-lockfile

# 2. Build shared packages in dependency order
RUN moon run models:build \
    && moon run validators:build \
    && moon run utils:build

RUN pnpm --filter @pentacore/frontend install @pentacore/models @pentacore/utils @pentacore/validators

RUN moon run ui:build

# ── Build the two SPAs in parallel stages ────────────────────────────────────
FROM deps AS build-internal
WORKDIR /app
RUN moon run internal:build

FROM deps AS build-portal
WORKDIR /app
RUN moon run portal:build

FROM deps AS build-user-docs
WORKDIR /app
RUN moon run user-docs:build

# ── Final nginx image ────────────────────────────────────────────────────────────────
FROM nginx:alpine
COPY --from=build-internal /app/frontend/dist/internal/browser /var/www/internal
COPY --from=build-portal   /app/frontend/dist/portal/browser   /var/www/portal
COPY --from=build-user-docs   /app/docs/user-docs/build   /var/www/user-docs
COPY nginx/nginx.conf /etc/nginx/nginx.conf

RUN mkdir -p /var/www/certbot

EXPOSE 80 443
