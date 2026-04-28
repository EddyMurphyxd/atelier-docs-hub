---
id: 002-revoke-api-key
unit: 010-mcp-connection-ux
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-23T00:00:00Z
assigned_bolt: 010-mcp-connection-ux
implemented: false
---

# Story: 002-revoke-api-key

## User Story

**As a** creator or reviewer
**I want** to revoke an API key I no longer need
**So that** I can prevent unauthorized access if a key is compromised or stale

## Acceptance Criteria

- [ ] **Given** I am on the API Keys page, **When** I click Revoke next to a key, **Then** a confirmation dialog appears asking me to confirm deletion
- [ ] **Given** I confirm revocation, **When** the API call succeeds, **Then** the key disappears from the list immediately
- [ ] **Given** a revoked key is used in an MCP client, **When** the MCP client makes a request, **Then** the server returns 401 Unauthorized
- [ ] **Given** I cancel the revocation dialog, **When** I return to the list, **Then** nothing has changed

## Technical Notes

- `DELETE /api/v1/api-keys/:id` — only the owning user can revoke (enforced at API layer)
- Immediate effect: hash deleted from DB; no grace period
- On success: `queryClient.invalidateQueries(['api-keys'])` to refresh list

## Dependencies

### Requires
- 001-generate-api-key (keys must exist to revoke)
- 006-api-key-backend (DELETE endpoint)

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Revoking the last key | Allowed; user can generate a new one |
| Attempting to revoke another user's key | API returns 403; UI never shows other users' keys |
| Revoke while MCP client mid-request | Request completes (in-flight); subsequent requests fail with 401 |

## Out of Scope

- Scheduled revocation / expiry
- Audit log of revocation events (future compliance bolt)
