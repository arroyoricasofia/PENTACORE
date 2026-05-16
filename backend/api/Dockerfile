# ── Base image with pnpm + moon ──────────────────────────────────────────────
FROM node:24-alpine AS base
RUN apk add --no-cache bash
RUN corepack enable && corepack prepare pnpm@10.24.0 --activate
RUN npm install -g @moonrepo/cli

# ── deps: full monorepo install so workspace:* links resolve ─────────────────
FROM base AS deps
WORKDIR /app

COPY pnpm-workspace.yaml pnpm-lock.yaml package.json ./
COPY tsconfig.* ./
COPY .moon/ ./.moon/
COPY packages/ ./packages/
COPY backend/ ./backend/
COPY frontend/ ./frontend/
COPY docs/ ./docs/

RUN pnpm install --frozen-lockfile

# Build shared packages in dependency order
RUN moon run models:build \
    && moon run validators:build \
    && moon run utils:build

# ── builder: compile the AdonisJS API ────────────────────────────────────────
FROM deps AS builder
WORKDIR /app

RUN pnpm --filter @pentacore/api install @pentacore/models @pentacore/utils @pentacore/validators

RUN moon run api:build

# ── runner: lean production image ────────────────────────────────────────────
FROM node:24-alpine AS runner
WORKDIR /app
ENV NODE_ENV=production

# Install Chromium and required libs for Puppeteer PDF generation
RUN apk add --no-cache \
    chromium \
    nss \
    freetype \
    harfbuzz \
    ca-certificates \
    ttf-freefont

# Tell Puppeteer to use the system Chromium instead of downloading its own
ENV PUPPETEER_SKIP_CHROMIUM_DOWNLOAD=true
ENV PUPPETEER_EXECUTABLE_PATH=/usr/bin/chromium-browser

RUN corepack enable && corepack prepare pnpm@10.24.0 --activate

# Copy pnpm workspace files so pnpm can resolve workspace:* references
COPY --from=builder /app/pnpm-workspace.yaml ./pnpm-workspace.yaml
COPY --from=builder /app/pnpm-lock.yaml ./pnpm-lock.yaml
COPY --from=builder /app/package.json ./package.json

# Copy the api package.json so pnpm knows this is a workspace member
COPY --from=builder /app/backend/api/package.json ./backend/api/package.json

# Copy the compiled build output to backend/api/build so it sits under the
# package root — this ensures Node module resolution walks up through
# backend/api/node_modules when looking for packages like reflect-metadata.
COPY --from=builder /app/backend/api/build ./backend/api/build

# Copy internal workspace packages (workspace:* deps resolve from here)
COPY --from=builder /app/packages/ ./packages/

# Copy seeder images to a SEPARATE directory (not under the volume mount).
# The entrypoint.sh will copy them into the uploads volume on container start,
# using -n (no-clobber) so real user uploads are never overwritten.
COPY --from=builder /app/backend/api/uploads ./backend/api/seed-uploads

# Copy optional CA cert for SSL database connections
COPY --from=builder /app/backend/api/certs /app/certs

# Install only production deps.
# pnpm places node_modules at /app/backend/api/node_modules and hoists
# shared deps to /app/node_modules — both are in Node's resolution path
# when running from /app/backend/api/build/.
RUN pnpm install --prod --no-frozen-lockfile --filter @pentacore/api...

# Copy and enable the entrypoint script that seeds static files into the volume
COPY backend/api/entrypoint.sh /app/entrypoint.sh
RUN chmod +x /app/entrypoint.sh

EXPOSE 3333

# WORKDIR must be under the api package so Node walks up through
# backend/api/node_modules when resolving imports.
WORKDIR /app/backend/api/build
CMD ["/app/entrypoint.sh"]
