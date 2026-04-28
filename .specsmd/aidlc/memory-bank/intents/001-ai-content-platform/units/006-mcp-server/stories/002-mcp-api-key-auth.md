---
id: 002-mcp-api-key-auth
unit: 006-mcp-server
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 006-mcp-server
implemented: false
---

# Story: 002-mcp-api-key-auth

## User Story

**As an** MCP client
**I want** to authenticate with an API key
**So that** the platform can identify which user is making requests

## Acceptance Criteria

- [ ] **Given** a valid API key is provided in the MCP request header, **When** a tool is called, **Then** it executes under the identity of the key's owner
- [ ] **Given** an invalid or missing API key, **When** a tool is called, **Then** an authentication error is returned
- [ ] **Given** a revoked API key, **When** used, **Then** an authentication error is returned
- [ ] **Given** a valid API key, **When** forwarded to backend API, **Then** the backend resolves it to a userId and applies normal RBAC

## Technical Notes

- API key passed as HTTP header: `X-API-Key: <key>`
- For stdio transport: key passed via MCP initialization params or environment variable
- MCP server forwards key to backend API which validates and resolves to userId
- Keys stored hashed in RDS; never returned in plaintext after creation
- Key management UI (create/revoke) in frontend (007-ai-content-platform-ui)

## Dependencies

### Requires
- 001-mcp-tool-registration

### Enables
- All tool handlers (auth required for all)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Key belongs to deactivated user | Auth error returned |
| Key sent over unencrypted connection | TLS enforced at API Gateway level |

## Out of Scope

- JWT-based MCP auth (API key only for v1)
- Per-tool permission scoping (all tools available to key owner's role)
