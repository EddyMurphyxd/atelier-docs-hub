# Build context: repo root  (docker build -f apps/backend/Dockerfile .)
FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /repo

# ── Install deps (layer-cached) ──────────────────────────────────────────────
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/db/package.json            packages/db/
COPY packages/auth-shared/package.json   packages/auth-shared/
COPY packages/ai-clients/package.json    packages/ai-clients/
COPY apps/backend/package.json           apps/backend/
RUN pnpm install --frozen-lockfile

# ── Build ────────────────────────────────────────────────────────────────────
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/db/          packages/db/
COPY packages/auth-shared/ packages/auth-shared/
COPY packages/ai-clients/  packages/ai-clients/
COPY apps/backend/         apps/backend/
# Generate Prisma client into node_modules/.prisma/client
RUN pnpm --filter @ai-content/db exec prisma generate
# Build workspace packages so their dist/ exists at runtime
RUN pnpm --filter @ai-content/db build
RUN pnpm --filter @ai-content/auth-shared build
RUN pnpm --filter @ai-content/ai-clients build
# Compile backend
RUN pnpm --filter @ai-content/backend build

# ── Runtime ──────────────────────────────────────────────────────────────────
FROM node:22-slim AS runtime
RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*
WORKDIR /app

# Copy the full pnpm store + all workspace node_modules (symlink trees)
COPY --from=build /repo/node_modules                              ./node_modules
COPY --from=build /repo/apps/backend/node_modules                 ./apps/backend/node_modules
COPY --from=build /repo/packages/db/node_modules                  ./packages/db/node_modules
# Built artifacts
COPY --from=build /repo/packages/db/dist                          ./packages/db/dist
COPY --from=build /repo/packages/db/prisma                        ./packages/db/prisma
COPY --from=build /repo/packages/db/package.json                  ./packages/db/package.json
COPY --from=build /repo/packages/auth-shared/dist                 ./packages/auth-shared/dist
COPY --from=build /repo/packages/auth-shared/package.json         ./packages/auth-shared/package.json
COPY --from=build /repo/packages/ai-clients/dist                  ./packages/ai-clients/dist
COPY --from=build /repo/packages/ai-clients/package.json          ./packages/ai-clients/package.json
COPY --from=build /repo/apps/backend/dist                         ./apps/backend/dist
COPY --from=build /repo/apps/backend/package.json                 ./apps/backend/package.json

ENV NODE_ENV=production
EXPOSE 3000

# Migrate then start
CMD ["sh", "-c", \
  "packages/db/node_modules/.bin/prisma migrate deploy --schema packages/db/prisma/schema.prisma \
   && node --enable-source-maps apps/backend/dist/index.js"]
