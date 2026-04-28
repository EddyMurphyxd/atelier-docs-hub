---
bolt: 006-mcp-server
stage: test
produced: 2026-04-22
---

# Test Walkthrough — Bolt 006 MCP Server

## Scope

Tests covering:
1. `packages/mcp-server/` — config, rate-limiter, backend client, tool surface, HTTP transport
2. Backend API-key surface consumed by the MCP server — use-case + HTTP tests

Unit tests mock only boundaries (fetch, clock, SessionRepository). Integration
tests for the HTTP transport run against an actual `http.Server` on an
ephemeral port with a real MCP client over `StreamableHTTPClientTransport`.

## Test Suites

### `packages/mcp-server/test/config.test.ts` (5 tests)

Covers env parsing: stdio vs http defaults, required backend base URL,
numeric coercion for `PORT` / `BODY_LIMIT_BYTES`, rate-limit defaults,
validation errors on malformed input.

### `packages/mcp-server/test/rate-limit.test.ts` (4 tests)

Token-bucket semantics using an injected `FakeClock`:
- initial capacity permits exactly `burst` calls
- refill rate restores tokens over time
- per-key independence (one caller exhausting its bucket does not affect another)
- invalid construction (`burst <= 0`, `refillPerSec <= 0`) throws

### `packages/mcp-server/test/backend-client.test.ts` (5 tests)

Drives the `BackendClient` with a mocked `fetch`:
- API-key → JWT exchange happens once then the cached token is reused
- on 401 the cached token is invalidated and one retry is performed
- non-OK responses surface as `BackendError` carrying `status` + `detail`
- exchange failures propagate as `BackendError`
- search query params (`q`, `limit`, `kind`) are URL-encoded correctly

### `packages/mcp-server/test/server.test.ts` (5 tests)

Uses `InMemoryTransport.createLinkedPair` so a real MCP `Client` can talk to
the built server with no process/socket overhead:
- advertises the 5 tools in the expected registry order
- `search_content` performs the key exchange then the search call
- `get_content` forwards the `id` path param unchanged
- backend `403` is rendered as `isError: true` with `{ status, detail }`
- invalid UUID input is rejected by the schema before any fetch is made

### `packages/mcp-server/test/http-transport.test.ts` (5 tests)

Starts the real HTTP transport on `port: 0`:
- `GET /health` returns `200 ok`
- request without `X-API-Key` → `401`
- request body over the 1 MB cap → `413` and the response is writable (the
  cap pauses the request instead of destroying the socket)
- token bucket triggers `429` at the configured burst
- end-to-end: a `StreamableHTTPClientTransport` client calls
  `search_content`, the stub backend answers, and the client receives the
  unwrapped JSON payload

### `apps/backend/src/application/api-key/exchange-api-key.use-case.test.ts` (5 tests)

Drives the exchange use case with an in-memory `ApiKeyRepository` and a stub
`SessionRepository`:
- happy path: valid key → short-lived JWT with `sub`/`jti` set
- revoked keys → `ApiKeyRevokedError`
- unknown keys → `ApiKeyInvalidError` (with the dummy-hash timing defence
  ensuring comparable latency)
- malformed keys (wrong prefix / length) → validation error
- session row is persisted with the JTI/expiry of the issued token

### `apps/backend/src/api/api-key/api-key.http.test.ts` (6 tests)

End-to-end HTTP test against an Express app wired to an in-memory Prisma
substitute. The `FakeClock` is constructed with `new Date()` so the jose
validator (which uses wall-clock) continues to accept issued tokens.
- `POST /api-keys` creates a key and returns the plaintext exactly once
- `GET /api-keys` lists keys without plaintext
- `DELETE /api-keys/:id` revokes
- `POST /auth/api-key/exchange` returns a valid session JWT
- exchange with a revoked key returns `401`
- exchange with a malformed key returns `400`

## Results

```
Test Files  34 passed (34)
Tests       240 passed (240)
Duration    ~2 s
```

Workspace `pnpm -r typecheck` is clean across all 8 projects. Builds
produce clean `dist/` output for `@ai-content/mcp-server`.

## Coverage Snapshot (v8)

Overall: **85.95 % stmts / 88.30 % branch / 92.34 % funcs** — well over
the 50 % gate in `bolt.md`.

Notable mcp-server areas:

| Area                  | % Stmts | Notes                                                            |
| --------------------- | ------: | ---------------------------------------------------------------- |
| `src/config.ts`       |  100.00 | fully exercised                                                  |
| `src/server.ts`       |  100.00 | branch gaps are the unreachable fallback paths in MCP SDK wiring |
| `src/backend/client`  |   92.92 | uncovered: rarely-hit branches in error parsing                  |
| `src/rate-limit`      |  100.00 | refill branch partially covered                                  |
| `src/tools/*`         |   93.82 | two `list-content` / `update-metadata` branch edges uncovered    |
| `src/transports/http` |   90.24 | uncovered: early-socket-close edge cases                         |
| `src/transports/stdio`|    0.00 | excluded by `bin.ts` — exercised manually via Claude Desktop     |

`bin.ts` is excluded from coverage because it is a thin process
bootstrapper; its behaviour is covered through the stdio smoke test and
HTTP integration test (for the two code paths it chooses between).

## What Intentionally Was Not Tested

- **`bin.ts` signal handling**: verified manually by sending SIGINT
  during `pnpm --filter @ai-content/mcp-server dev` and confirming a
  clean shutdown.
- **Claude Desktop integration**: requires the `claude_desktop_config.json`
  described in `packages/mcp-server/README.md`; covered by manual smoke
  test per the bolt's "runs via stdio" success criterion.

## Follow-ups

- Future: add contract tests against the real backend in an integration
  environment once the deploy pipeline for the MCP server exists. The
  current `BackendClient` tests are all fetch-mocked.
- Future: surface tool schemas in `list_tools` documentation so MCP hosts
  can render structured forms — not required by bolt 006 stories.
