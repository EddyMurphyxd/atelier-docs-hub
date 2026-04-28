# Build context: repo root  (docker build -f apps/frontend/Dockerfile .)
FROM node:22-slim AS base
ENV PNPM_HOME=/pnpm
ENV PATH="$PNPM_HOME:$PATH"
RUN corepack enable && corepack prepare pnpm@9 --activate
WORKDIR /repo

# ── Install deps ─────────────────────────────────────────────────────────────
FROM base AS deps
COPY package.json pnpm-lock.yaml pnpm-workspace.yaml ./
COPY apps/frontend/package.json apps/frontend/
# pnpm needs all workspace package.json files to resolve the graph
COPY packages/db/package.json            packages/db/
COPY packages/auth-shared/package.json   packages/auth-shared/
COPY packages/ai-clients/package.json    packages/ai-clients/
COPY packages/mcp-server/package.json    packages/mcp-server/
RUN pnpm install --frozen-lockfile

# ── Build ─────────────────────────────────────────────────────────────────────
FROM deps AS build
COPY tsconfig.base.json ./
COPY apps/frontend/ apps/frontend/
# VITE_API_BASE_URL must be an empty string when the frontend is served
# behind the same ALB as the backend (relative /api/* calls work via nginx proxy_pass is NOT used here —
# the ALB listener rules route /api/* to the backend target group directly,
# so relative URLs in the SPA resolve correctly).
ARG VITE_API_BASE_URL=""
ENV VITE_API_BASE_URL=${VITE_API_BASE_URL}
ARG VITE_MCP_SERVER_URL=""
ENV VITE_MCP_SERVER_URL=${VITE_MCP_SERVER_URL}
RUN pnpm --filter @ai-content/frontend build

# ── Runtime (nginx) ──────────────────────────────────────────────────────────
FROM nginx:1.27-alpine AS runtime
COPY --from=build /repo/apps/frontend/dist /usr/share/nginx/html
COPY apps/frontend/nginx.conf /etc/nginx/conf.d/default.conf
EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]
