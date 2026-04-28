---
stage: implement
bolt: 006-mcp-server
created: 2026-04-22T19:40:00Z
---

## Implementation Walkthrough: 006-mcp-server

### What shipped

A new workspace package `packages/mcp-server/` plus minimal backend changes to support API-key → JWT exchange.

The MCP server is a **thin adapter**: every tool call is proxied as an authenticated HTTP call against the existing Hono backend. The MCP server never touches the DB, never duplicates business logic, and never holds per-user state beyond a short-lived JWT cache.

### Package layout

```
packages/mcp-server/
├── package.json           # @ai-content/mcp-server, bin: ai-content-platform-mcp
├── tsconfig.json
├── README.md              # User-facing: env vars, Claude Desktop config
└── src/
    ├── bin.ts             # CLI entrypoint — picks transport, wires deps
    ├── config.ts          # loadConfigFromEnv
    ├── server.ts          # buildServer() — registers tools on McpServer
    ├── backend/
    │   ├── client.ts      # BackendClient — JWT cache + typed call helpers
    │   └── types.ts
    ├── tools/
    │   ├── index.ts       # toolRegistry (ordered: search/list first)
    │   ├── types.ts       # ToolDefinition<Shape>, ToolContext
    │   ├── search-content.ts
    │   ├── list-content.ts
    │   ├── get-content.ts
    │   ├── publish-content.ts
    │   └── update-metadata.ts
    ├── rate-limit/
    │   └── token-bucket.ts
    └── transports/
        ├── http.ts        # StreamableHTTPServerTransport (stateless)
        └── stdio.ts       # StdioServerTransport
```

### Backend additions

| File | What |
|------|------|
| `packages/db/prisma/schema.prisma` | `ApiKey` model, `User.apiKeys` relation |
| `packages/db/prisma/migrations/20260422181500_add_api_keys/` | CREATE TABLE + indexes |
| `apps/backend/src/domain/api-key/` | entity, errors, repository port, key generator service |
| `apps/backend/src/application/api-key/` | create / list / revoke / exchange use cases |
| `apps/backend/src/infrastructure/api-key/` | Prisma repo + composition root |
| `apps/backend/src/api/api-key/api-key.routes.ts` | `POST /exchange`, `POST`/`GET`/`DELETE /api-keys` |
| `apps/backend/src/app.ts` | Exchange mounted BEFORE JWT middleware; management AFTER |
| `apps/backend/src/api/error.middleware.ts` | `InvalidApiKeyError` → 401, `ApiKeyNotFoundError` → 404 |

### Design decisions worth preserving

**1. Key exchange mounted before the JWT middleware.**
The API key IS the credential for the exchange endpoint — requiring a JWT to get a JWT is a chicken-and-egg. Management endpoints (create/list/revoke) DO sit behind the JWT middleware: you prove who you are with a login JWT, then create an API key you can hand to a non-browser client (CoPilot, Claude Desktop).

**2. Prefix-indexed lookup, bcrypt authenticator.**
Raw key format: `acp_<24 random base64url bytes>`. The first 12 chars (`acp_` + 8 chars) are stored as `prefix` and indexed. Exchange looks up candidates by prefix, then `bcrypt.compare` against the stored hash. Avoids full-table scans; keeps the hash as the actual authenticator.

**3. Dummy hash compare on lookup miss.**
On prefix miss, we still call `bcrypt.compare(candidateKey, DUMMY_HASH)` before returning 401. Keeps the timing profile of the hit path, preventing a timing oracle that distinguishes "prefix unknown" from "prefix known, hash wrong."

**4. Per-request McpServer for HTTP transport.**
The MCP SDK's `registerTool` handler doesn't natively carry per-request context. We instantiate a fresh `McpServer` per HTTP request and close over the request's API key inside the tool context. Stateless mode (`sessionIdGenerator: undefined`) means no session coordination cost; each request stands alone.

**5. SHA256-keyed JWT cache.**
`BackendClient.getToken(apiKey)` caches by `sha256(apiKey)`, not by the raw key — avoids keeping the raw key in the Map as plaintext longer than necessary. Cache entry TTL tracks `jwtExpiresAt - skew`. On backend 401, we invalidate and retry once (handles the race where a key is revoked during a live JWT window).

**6. In-process token bucket, keyed by API key.**
Simpler than a shared backing store and correct for a single-replica Fargate service. If we horizontally scale, the per-replica allowance becomes the effective per-client allowance * replicas — an acceptable overshoot that we can tighten later with a Redis bucket if needed. Picked over "defer to infra rate limiting" because WAF rate limits run at IP granularity, not API-key granularity — wrong shape for multi-tenant usage from the same corporate egress.

**7. 1 MB body cap, enforced at transport.**
Every tool payload we expect is a few KB of JSON — the cap exists to turn away pathological bodies before they ever reach JSON.parse or the MCP SDK.

**8. No CORS; no mTLS.**
Clients are server-side (CoPilot connector, ChatGPT Enterprise, Claude Desktop). No browsers hit this endpoint directly, so CORS would be noise. TLS terminates at the ALB; mTLS was considered and rejected for v1 (API keys are sufficient credential).

### Tool registry ordering

`toolRegistry` is ordered **read-first** (`searchContentTool`, `listContentTool`, `getContentTool`) **before** write operations (`publishContentTool`, `updateMetadataTool`). Some MCP-consuming LLMs bias toward the first few listed tools when picking an action; this ordering nudges them to explore before mutating.

### What's NOT in this bolt

- Interaction tools (`get_comments`, `add_comment`) — bolt 004 deprioritized, follow-up bolt will add.
- Fargate Terraform / deployment — infra bolt.
- API-key rotation / expiry policy / scopes — minimal v1: create, list, revoke.
- MCP resources & prompts — tools only.

### Acceptance map

| Criterion | Where |
|-----------|-------|
| 5 tools registered with correct schemas | `src/tools/*.ts` + `src/tools/index.ts` |
| Handlers call backend over HTTP (no DB) | `BackendClient` usage in every tool |
| Invalid key → auth error | `BackendError(401)` → `errorResult` in `server.ts` |
| Valid key cached | `BackendClient.jwtCache` |
| HTTP transport on `MCP_PORT` | `transports/http.ts` + `bin.ts` |
| `GET /health` → 200 | `transports/http.ts` |
| stdio transport | `transports/stdio.ts` + `bin.ts` |
| Same tool code both transports | `buildServer` is transport-agnostic |
| Claude Desktop config example | `README.md` |
