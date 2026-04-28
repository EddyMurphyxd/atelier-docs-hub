---
id: 001-generate-api-key
unit: 010-mcp-connection-ux
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-23T00:00:00Z
assigned_bolt: 010-mcp-connection-ux
implemented: false
---

# Story: 001-generate-api-key

## User Story

**As a** creator or reviewer
**I want** to generate a named personal API key from my account settings
**So that** I can authenticate MCP clients (Claude Desktop) with my identity

## Acceptance Criteria

- [ ] **Given** I navigate to Settings → API Keys, **When** the page loads, **Then** I see my existing keys (name, prefix `****XXXX`, created date, last-used date) and a "Generate New Key" button
- [ ] **Given** I click "Generate New Key" and provide a name, **When** I confirm, **Then** a modal displays the full plaintext key with a copy button and a clear warning "This key will not be shown again"
- [ ] **Given** I close the modal, **When** I return to the key list, **Then** the new key appears with its name and masked prefix — plaintext is gone
- [ ] **Given** I try to generate a key without providing a name, **When** I click confirm, **Then** validation error is shown and no API call is made
- [ ] **Given** I already have 10 keys, **When** I try to generate another, **Then** I see an error "Maximum 10 API keys per user"

## Technical Notes

- `POST /api/v1/api-keys` with `{ name: string }` → returns `{ id, name, key (plaintext), prefix, createdAt }`
- Backend stores `bcrypt(key)` hash and `prefix` (last 4 chars); never stores plaintext
- Frontend receives plaintext once; display in `GeneratedKeyModal`, never cache in state beyond modal lifecycle
- Key format: `acp_` prefix + 32 random chars (e.g. `acp_a1b2c3d4e5f6g7h8i9j0k1l2m3n4o5p6`)

## Dependencies

### Requires
- 006-api-key-backend (backend endpoints must exist)

### Enables
- 002-revoke-api-key
- 003-connect-page (uses key in config snippet)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| User closes modal without copying | Key is still valid; can be revoked and regenerated |
| Duplicate key name | Allow (names are labels only, not unique identifiers) |
| Generation fails (DB error) | Show toast error; no key created |

## Out of Scope

- Key expiry / rotation policy (future)
- Admin-generated keys on behalf of users (future)
