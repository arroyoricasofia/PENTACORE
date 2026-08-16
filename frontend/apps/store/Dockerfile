FROM node:24-alpine AS base
RUN apk add --no-cache bash
RUN corepack enable && corepack prepare pnpm@10.24.0 --activate
RUN npm install -g @moonrepo/cli

ENV NODE_OPTIONS="--max-old-space-size=2048"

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

# 1. Install ALL workspace dependencies with BuildKit pnpm store cache
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --frozen-lockfile

# 2. Build shared packages in dependency order
RUN moon run models:build \
    && moon run validators:build \
    && moon run utils:build


# ── builder: compile the store app ──────────────────────────────────────────
FROM deps AS builder
WORKDIR /app

RUN pnpm --filter @pentacore/frontend install @pentacore/models @pentacore/utils @pentacore/validators

RUN moon run ui:build

RUN moon run store:build

# Ensure lockfile is up-to-date with current overrides config before copying to runner
RUN --mount=type=cache,id=pnpm-store,target=/root/.local/share/pnpm/store \
    pnpm install --no-frozen-lockfile

# ── runner: lean SSR production image ─────────────────────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable && corepack prepare pnpm@10.24.0 --activate

# Copy workspace structure so pnpm can resolve workspace:* references
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder /app/package.json ./package.json

# Copy workspace packages with their built artifacts
COPY --from=builder /app/packages/ ./packages/

# Copy the SSR build output
COPY --from=builder /app/frontend/dist/store ./dist
COPY --from=builder /app/frontend/package.json ./frontend/package.json

# Install production dependencies (pnpm can now resolve workspace:* refs)
RUN pnpm install --prod --no-frozen-lockfile

EXPOSE 4000
CMD ["node", "dist/server/server.mjs"]
