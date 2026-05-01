FROM node:24-alpine AS base
RUN corepack enable && corepack prepare pnpm@latest --activate
RUN npm install -g @moonrepo/cli

# ── deps: install the full monorepo so workspace:* links resolve ──────────────
FROM base AS deps
WORKDIR /app

# Bring in everything pnpm needs to understand the workspace graph
COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY tsconfig.* ./
COPY .moon/ ./.moon/
COPY packages/ ./packages/
COPY backend/ ./backend/
COPY frontend/ ./frontend/
COPY docs/ ./docs/

RUN pnpm install --frozen-lockfile

RUN moon run models:build \
    && pnpm --filter @pentacore/validators install @pentacore/models \
    && moon run validators:build \
    && moon run utils:build

FROM deps AS builder
WORKDIR /app

RUN pnpm --filter @pentacore/api install @pentacore/models @pentacore/utils @pentacore/validators

RUN moon run api:build

# Ensure lockfile is up-to-date with current overrides config before copying to runner
RUN pnpm install --frozen-lockfile

# ── runner: lean production image ─────────────────────────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

RUN corepack enable && corepack prepare pnpm@latest --activate

# Copy workspace structure so pnpm can resolve workspace:* references
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder /app/package.json ./package.json

# Copy workspace packages with their built artifacts
COPY --from=builder /app/packages/ ./packages/

# Copy built API output
COPY --from=builder /app/backend/api/build ./build
COPY --from=builder /app/backend/api/package.json ./package.json

# Install production dependencies (pnpm can now resolve workspace:* refs)
RUN pnpm install --prod --no-frozen-lockfile

EXPOSE 3333
CMD ["node", "build/bin/server.js"]
