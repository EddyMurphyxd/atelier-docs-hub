# Build context: repo root  (docker build -f packages/mcp-server/Dockerfile .)
FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /repo

# ── Install deps ─────────────────────────────────────────────────────────────
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY packages/mcp-server/package.json packages/mcp-server/
# workspace graph stubs
COPY packages/db/package.json            packages/db/
COPY packages/auth-shared/package.json   packages/auth-shared/
COPY packages/ai-clients/package.json    packages/ai-clients/
COPY apps/backend/package.json           apps/backend/
COPY apps/frontend/package.json          apps/frontend/
RUN pnpm install --frozen-lockfile

# ── Build ─────────────────────────────────────────────────────────────────────
FROM deps AS build
COPY tsconfig.base.json ./
COPY packages/mcp-server/ packages/mcp-server/
RUN pnpm --filter @ai-content/mcp-server build

# ── Runtime ──────────────────────────────────────────────────────────────────
FROM node:22-slim AS runtime
WORKDIR /app
COPY --from=build /repo/node_modules                            ./node_modules
COPY --from=build /repo/packages/mcp-server/node_modules        ./packages/mcp-server/node_modules
COPY --from=build /repo/packages/mcp-server/dist                ./packages/mcp-server/dist
COPY --from=build /repo/packages/mcp-server/package.json        ./packages/mcp-server/package.json

ENV NODE_ENV=production
ENV MCP_TRANSPORT=http
ENV MCP_PORT=4000
EXPOSE 4000
CMD ["node", "--enable-source-maps", "packages/mcp-server/dist/bin.js"]
