---
stage: plan
bolt: 006-mcp-server
created: 2026-04-22T18:15:00Z
---

## Implementation Plan: 006-mcp-server

### Objective

Deliver a standalone MCP server that exposes the AI Content Platform's backend capabilities as MCP tools, authenticated by API key, runnable over both HTTP (prod/Fargate, CoPilot / ChatGPT Enterprise) and stdio (dev / Claude Desktop). All business logic is delegated to the existing Hono backend via HTTP — the MCP server is a thin, stateless adapter.

### Stories Included

- **001-mcp-tool-registration** — register tools with correct JSON Schemas and handlers
- **002-mcp-api-key-auth** — validate API key and resolve to user identity (via backend)
- **003-mcp-http-transport** — `StreamableHTTPServerTransport`, configurable port
- **004-mcp-stdio-transport** — `StdioServerTransport`, env-driven transport selection

### Deliverables

- New workspace package `packages/mcp-server/` with:
  - Tool registry (schema + handler per tool)
  - Backend HTTP client (delegates to Hono API, forwards API key → JWT exchange)
  - Transport factory (HTTP vs stdio via `MCP_TRANSPORT` env)
  - Auth middleware: resolve `X-API-Key` (HTTP header) or `API_KEY` (env, stdio) to backend identity
  - CLI entrypoint (`bin/ai-content-platform-mcp`) for `npx` use
  - Dockerfile stub for Fargate (prod parity — not deployed in this bolt)
- Backend additions (minimal, to support API-key auth):
  - `api_keys` table + Prisma migration (`id`, `userId`, `hash`, `label`, `createdAt`, `lastUsedAt`, `revokedAt`)
  - `POST /api/v1/auth/api-key/exchange` — validates a raw key, returns a short-lived JWT (same shape as login response)
  - `POST /api/v1/auth/api-keys` / `GET` / `DELETE` — minimal management endpoints (CRUD, returns raw key once at creation only)
- Example `claude_desktop_config.json` in `packages/mcp-server/README.md`
- `implementation-walkthrough.md` documenting structure & decisions

### Dependencies

| Bolt | Status | Role | How we handle |
|------|--------|------|---------------|
| 001-auth-service | ✅ complete | JWT issuing, identity resolution | Reuse `@ai-content/auth-shared` + extend login path for key→JWT exchange |
| 002-content-service | ✅ complete | `publish_content`, `get_content`, `list_content`, `update_metadata` | Call existing `/api/v1/content*` routes |
| 003-access-service | ✅ complete | Access-filtered listing/grants | Already applied by backend — nothing to add in MCP |
| 005-search-service | ✅ complete | `search_content` | Call existing `/api/v1/search` |
| 004-interaction-service | 🚫 **deprioritized** (out of scope, does not block) | Would provide `get_comments`, `add_comment` | Ship without those tools |

### Scope Decision: Interaction Tools

Per user direction, 004-interaction-service is deprioritized and MUST NOT block this bolt.

**Ship 5 tools**: `publish_content`, `search_content`, `get_content`, `list_content`, `update_metadata`.

Omit `get_comments` / `add_comment` from the registered tool set entirely (no failing stubs — MCP clients should trust the advertised catalogue). When 004 lands later, a follow-up bolt can add those tools without touching anything else in this package.

### Technical Approach

#### 1. Package shape

```
packages/mcp-server/
├── package.json          # name: @ai-content/mcp-server, bin: ai-content-platform-mcp
├── src/
│   ├── index.ts          # entrypoint: wire server + transport, start
│   ├── server.ts         # buildServer(deps) — creates MCP Server, registers tools
│   ├── transports/
│   │   ├── http.ts       # createHttpTransport(port) → StreamableHTTPServerTransport
│   │   └── stdio.ts      # createStdioTransport() → StdioServerTransport
│   ├── tools/
│   │   ├── index.ts      # tool registry + types
│   │   ├── publish-content.ts
│   │   ├── search-content.ts
│   │   ├── get-content.ts
│   │   ├── list-content.ts
│   │   └── update-metadata.ts
│   ├── backend/
│   │   ├── client.ts     # HTTP client → Hono backend; handles JWT caching per key
│   │   └── types.ts
│   └── auth/
│       └── api-key.ts    # extract key from header/env, exchange for JWT
└── test/
    ├── server.test.ts
    ├── tools/*.test.ts
    └── transports/*.test.ts
```

#### 2. Transport selection

- `MCP_TRANSPORT=http|stdio` env var (default: `stdio` in dev, `http` when `NODE_ENV=production`)
- `MCP_PORT` (default 3001)
- `API_BASE_URL` (default `http://localhost:3000`) — backend Hono URL
- `API_KEY` (stdio only) — set in Claude Desktop config
- Same tool/handler code runs in both transports (pure adapter pattern)

#### 3. Auth flow (API key → JWT exchange)

```
MCP client --[X-API-Key or env API_KEY]--> MCP server
MCP server --[POST /api/v1/auth/api-key/exchange {key}]--> Hono backend
Hono backend --[bcrypt.compare against api_keys.hash]--> validates, issues short JWT
MCP server caches JWT in-memory (keyed by sha256(raw key), TTL = JWT exp - 60s)
MCP server --[Authorization: Bearer <jwt>]--> Hono backend for actual tool calls
```

Caching: avoids a key-exchange round-trip per tool call. Cache key is `sha256(apiKey)` to avoid storing raw key in memory longer than necessary. Cache invalidates on JWT expiry or on 401 response from backend.

#### 4. Tool handler pattern

Each tool handler receives `{ input, identity, backend }` and returns a JSON-serializable result. Errors are caught at the registry boundary and converted to MCP error responses — never throw raw exceptions to the SDK (that would crash the connection).

#### 5. Backend changes (API-key auth)

Kept deliberately minimal — NOT a full API-key feature. Just enough to make MCP auth work:

- Migration: `api_keys` table
- `api-key.service.ts`: hash on create (bcrypt 10 rounds), compare on exchange, record `lastUsedAt`
- Exchange endpoint returns same `{token, expiresAt, user}` shape as login (reuse JWT issuer)
- Management endpoints guarded by `jwtMiddleware` (users manage their own keys). Raw key shown exactly once in create response; never retrievable thereafter.

#### 6. Tests

- Unit: tool registry (schema validation, handler invocation), API-key auth (extraction, JWT caching), transport factory
- Integration: in-memory MCP client → in-memory MCP server, tools end-to-end against a mocked backend HTTP client
- HTTP test: real `StreamableHTTPServerTransport` on ephemeral port, real MCP SDK client
- Backend: `api-key.http.test.ts` — exchange endpoint happy/sad paths, key management CRUD

### Acceptance Criteria

- [ ] All 5 shipped tools registered with correct names, descriptions, JSON Schemas (story 001)
- [ ] Tool handlers delegate to backend via HTTP (not direct DB) (story 001)
- [ ] Invalid/missing API key returns MCP auth error (story 002)
- [ ] Valid API key is exchanged for JWT and cached (story 002)
- [ ] `MCP_TRANSPORT=http` starts `StreamableHTTPServerTransport` on `MCP_PORT` (story 003)
- [ ] `GET /health` returns 200 on HTTP transport (story 003)
- [ ] `MCP_TRANSPORT=stdio` starts `StdioServerTransport` reading from stdin/stdout (story 004)
- [ ] Same tool codepath works across both transports (story 004)
- [ ] `claude_desktop_config.json` example in README is copy-pasteable (story 004)
- [ ] Tests passing; coverage > 50% (unit-brief NFR)

### Out of Scope (deferred)

- `get_comments` / `add_comment` tools (interaction-service deprioritized)
- Terraform / Fargate deployment (infra bolt)
- WebSocket transport
- mTLS between MCP client and server
- JWT-based MCP auth (API key only for v1)
- Per-tool permission scoping
- MCP resources & prompts
- API-key rotation, expiry policy, scopes/permissions beyond user role

### Risk & Uncertainty

- **Low** overall (avg_uncertainty: 1 per bolt metadata). MCP TypeScript SDK is mature; pattern is well-documented; all downstream services already exist.
- JWT caching is a small correctness risk if keys are revoked during a live JWT window — accept short window (≤ JWT TTL); mitigated by short TTL on the exchange JWT (15 min).
