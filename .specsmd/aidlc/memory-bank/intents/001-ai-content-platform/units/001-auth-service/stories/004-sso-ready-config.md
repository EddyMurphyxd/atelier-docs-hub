---
id: 004-sso-ready-config
unit: 001-auth-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 001-auth-service
implemented: false
---

# Story: 004-sso-ready-config

## User Story

**As a** platform operator
**I want** auth configuration to be fully environment-variable driven
**So that** we can swap to SSO (Entra ID, Okta) without changing application code

## Acceptance Criteria

- [ ] **Given** `JWT_ISSUER`, `JWT_PUBLIC_KEY`, `JWT_PRIVATE_KEY` env vars are set, **When** the service starts, **Then** all JWT operations use these values
- [ ] **Given** a future OIDC provider is configured via env vars, **When** the service restarts, **Then** auth works with the new provider without code changes
- [ ] **Given** missing required auth env vars, **When** the service starts, **Then** startup fails with a clear error message

## Technical Notes

- Required env vars: `JWT_ISSUER`, `JWT_PUBLIC_KEY` (RS256 public key PEM), `JWT_PRIVATE_KEY` (RS256 private key PEM)
- Keys loaded from AWS Secrets Manager at startup (not hardcoded in env)
- Config validation at startup using `zod` schema

## Dependencies

### Requires
- 001-user-login

### Enables
- Future SSO migration (no code changes needed)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Malformed PEM key in env | Startup fails with descriptive error |
| Key rotation (new key deployed) | Restart required; no live rotation in v1 |

## Out of Scope

- Live key rotation without restart (future bolt)
- OIDC discovery endpoint integration (future SSO bolt)
