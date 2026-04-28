---
unit: 010-mcp-connection-ux
intent: 001-ai-content-platform
phase: construction
status: complete
unit_type: frontend
default_bolt_type: simple-construction-bolt
created: 2026-04-23T00:00:00Z
updated: 2026-04-23T21:00:00Z
---

# Unit Brief: MCP Connection UX

## Purpose

Solve the onboarding gap: users have no way to connect Claude Desktop (or other MCP clients) to the deployed ai-content MCP server. This unit delivers:

1. **API Key Management UI** — users generate personal API keys scoped to their identity
2. **"Connect to Claude Desktop" setup page** — generates a ready-to-paste `claude_desktop_config.json` snippet
3. **MCP `get_connection_config` tool** — so Claude itself can tell users how to connect (self-describing server)

## Scope

### In Scope
- Personal API key generation + revocation in the UI (Creator and Reviewer roles)
- API key listing (masked, show last 4 chars only)
- "Connect" page: rendered setup guide + dynamic `claude_desktop_config.json` snippet with user's API key pre-filled
- Copy-to-clipboard button for config snippet
- MCP tool `get_connection_config` → returns JSON config snippet as text (no auth required beyond valid API key)
- Backend: `POST /api/v1/api-keys`, `GET /api/v1/api-keys`, `DELETE /api/v1/api-keys/:id` endpoints (stored hashed, plaintext shown once)

### Out of Scope
- OAuth / PKCE flow for MCP auth (future)
- Admin-managed API keys (keys are personal, per-user)
- ChatGPT Enterprise / CoPilot connector config (different format — future bolt)
- Key rotation / expiry (future)

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-8 | MCP auth: API key scoped to user identity | Must |
| FR-8 | stdio transport for Claude Desktop | Must |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| APIKey | Personal API key for MCP auth | id, userId, name, keyHash, keyPrefix (last 4), createdAt, lastUsedAt |

### Key API Endpoints (new)
| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/api-keys` | POST | Generate new API key (returns plaintext once) |
| `/api/v1/api-keys` | GET | List user's keys (masked) |
| `/api/v1/api-keys/:id` | DELETE | Revoke key |

### Key MCP Tool (new)
| Tool | Description | Output |
|------|-------------|--------|
| `get_connection_config` | Returns Claude Desktop config snippet for this server | JSON string |

### Key UI Pages / Components
| Component | Description |
|-----------|-------------|
| `APIKeysPage` | List + generate + revoke personal API keys |
| `GeneratedKeyModal` | One-time display of plaintext key with copy button |
| `ConnectPage` | Setup guide + dynamic config snippet generator |
| `ConfigSnippet` | Syntax-highlighted JSON with copy-to-clipboard |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 6 |
| Must Have | 6 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-generate-api-key | User generates a personal API key | Must | Planned |
| 002-revoke-api-key | User revokes an API key | Must | Planned |
| 003-connect-page | Connect page with setup guide and config snippet | Must | Planned |
| 004-copy-config-snippet | User copies claude_desktop_config.json snippet | Must | Planned |
| 005-get-connection-config-tool | MCP tool returns connection config | Must | Planned |
| 006-api-key-backend | Backend API key CRUD endpoints | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | JWT for scoping keys to userId |
| 006-mcp-server | Add `get_connection_config` tool to existing server |
| 007-ai-content-platform-ui | Nav/routing scaffold to add new pages |

### Depended By
| Unit | Reason |
|------|--------|
| None | Terminal unit |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| Backend API (Hono) | New API key CRUD routes | Low |
| `@modelcontextprotocol/sdk` | Add new tool to existing MCP server | Low |

---

## Technical Context

### Suggested Technology
- Backend: new Hono routes under `/api/v1/api-keys` with Prisma; key stored as `bcrypt` hash, prefix stored for display
- Frontend: new React pages `APIKeysPage` + `ConnectPage` under existing router
- Config snippet: template string with `MCP_SERVER_URL` (from env) + user's API key interpolated
- `get_connection_config` MCP tool: no additional DB call needed — returns static template with server URL

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| Backend API | HTTP | REST/JSON |
| MCP server (`006-mcp-server`) | Code extension | TypeScript |

### Data Storage
| Data | Type | Notes |
|------|------|-------|
| API keys | PostgreSQL (hashed) | Plaintext shown once at generation, then discarded |
| Key prefix | PostgreSQL (last 4 chars) | For display in key list |

---

## Constraints

- Plaintext API key must NEVER be stored or logged — show once, gone forever
- `get_connection_config` tool must work without the user having to explain their setup
- Config snippet must include both HTTP (prod) and stdio (local) config examples
- Key name (label) required at generation to help users identify keys

---

## Success Criteria

### Functional
- [ ] User can generate a named API key; plaintext shown once with copy button
- [ ] Key list shows name, prefix, creation date, last-used date
- [ ] User can revoke any own key; revocation is immediate
- [ ] Connect page renders step-by-step guide and pre-filled config snippet
- [ ] Copy button copies valid JSON to clipboard
- [ ] MCP `get_connection_config` returns correct JSON for current server URL

### Non-Functional
- [ ] Key generation endpoint < 200ms

### Quality
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 010-mcp-connection-ux | simple-construction-bolt | 001–006 | API key management + MCP connect UX |
