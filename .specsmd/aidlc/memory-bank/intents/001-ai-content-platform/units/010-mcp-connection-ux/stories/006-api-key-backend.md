---
id: 006-api-key-backend
unit: 010-mcp-connection-ux
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-23T00:00:00Z
assigned_bolt: 010-mcp-connection-ux
implemented: false
---

# Story: 006-api-key-backend

## User Story

**As a** platform engineer
**I want** secure API key CRUD endpoints on the backend
**So that** the UI and MCP server have a stable, safe interface for key management

## Acceptance Criteria

- [ ] **Given** an authenticated user POSTs to `/api/v1/api-keys` with `{ name }`, **When** the request is processed, **Then** a new key is generated, stored hashed (bcrypt), and the plaintext key is returned once in the response
- [ ] **Given** an authenticated user GETs `/api/v1/api-keys`, **When** the request is processed, **Then** a list of their keys is returned with `id, name, prefix, createdAt, lastUsedAt` — no hashes or plaintext
- [ ] **Given** an authenticated user DELETEs `/api/v1/api-keys/:id`, **When** the request is processed, **Then** the key record is deleted and subsequent MCP requests using that key receive 401
- [ ] **Given** an unauthenticated request hits any `/api/v1/api-keys` endpoint, **When** processed, **Then** 401 is returned
- [ ] **Given** a user tries to DELETE another user's key, **When** processed, **Then** 403 is returned
- [ ] **Given** an MCP request arrives with `x-api-key` header, **When** the MCP auth middleware validates it, **Then** `bcrypt.compare` resolves to the owning userId (updates `lastUsedAt`)

## Technical Notes

- New Prisma model `ApiKey`: `id, userId, name, keyHash, prefix, createdAt, lastUsedAt`
- Key generation: `crypto.randomBytes(24).toString('base64url')` prefixed with `acp_`
- Store: `keyHash = await bcrypt.hash(plaintext, 10)`, `prefix = plaintext.slice(-4)`
- MCP server's existing API key auth middleware: iterate user's keys, `bcrypt.compare` against each hash (≤10 keys per user → acceptable performance)
- `lastUsedAt` updated on successful MCP authentication via `UPDATE api_keys SET last_used_at = NOW() WHERE id = ?`
- Max 10 keys per user enforced at DB level via check constraint + application validation

## Dependencies

### Requires
- 001-auth-service (JWT auth middleware already in place)

### Enables
- 001-generate-api-key
- 002-revoke-api-key
- 003-connect-page

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| bcrypt compare on 10 keys per request | ~10 × 10ms = 100ms max; acceptable for MCP auth path |
| DB unavailable during key validation | MCP returns 503; graceful error |
| Key name > 100 chars | Validation error 400 |

## Out of Scope

- Key rotation (generating a new key while keeping the old one active for a grace period)
- Rate limiting per API key (future)
- Key scopes / permissions (future — all keys have same permissions as owning user for v1)
