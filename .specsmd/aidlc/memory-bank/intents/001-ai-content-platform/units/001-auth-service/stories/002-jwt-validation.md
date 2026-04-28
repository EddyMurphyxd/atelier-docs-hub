---
id: 002-jwt-validation
unit: 001-auth-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 001-auth-service
implemented: false
---

# Story: 002-jwt-validation

## User Story

**As a** backend service
**I want** to validate JWTs on every protected request
**So that** only authenticated users can access protected resources

## Acceptance Criteria

- [ ] **Given** a valid JWT in Authorization header, **When** a protected endpoint is called, **Then** the request proceeds with userId and role attached to context
- [ ] **Given** an expired JWT, **When** a protected endpoint is called, **Then** 401 is returned
- [ ] **Given** a tampered JWT, **When** a protected endpoint is called, **Then** 401 is returned
- [ ] **Given** no Authorization header, **When** a protected endpoint is called, **Then** 401 is returned

## Technical Notes

- Implemented as Hono middleware shared across all backend units
- Uses `jose` library for RS256 verification
- Public key loaded from env var `JWT_PUBLIC_KEY`
- Middleware attaches `{ userId, role }` to Hono context for downstream handlers

## Dependencies

### Requires
- 001-user-login (JWT issuance must exist)

### Enables
- All protected endpoints across all backend units

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| JWT issued by different key (wrong issuer) | 401 |
| JWT with future `iat` | 401 |
| Malformed Authorization header format | 401 |

## Out of Scope

- Token refresh (future bolt)
- Revocation / blacklist (future bolt)
