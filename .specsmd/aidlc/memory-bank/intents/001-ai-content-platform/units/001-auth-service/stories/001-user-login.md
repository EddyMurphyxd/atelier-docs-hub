---
id: 001-user-login
unit: 001-auth-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 001-auth-service
implemented: false
---

# Story: 001-user-login

## User Story

**As a** platform user
**I want** to log in with my email and password
**So that** I can access the platform securely

## Acceptance Criteria

- [ ] **Given** I enter a valid email and password, **When** I submit the login form, **Then** I receive a JWT and am redirected to the home page
- [ ] **Given** I enter an invalid password, **When** I submit, **Then** I see "Invalid credentials" and no JWT is issued
- [ ] **Given** I enter a non-existent email, **When** I submit, **Then** I see "Invalid credentials" (no user enumeration)
- [ ] **Given** a successful login, **When** the JWT is issued, **Then** it is RS256-signed with 1h expiry

## Technical Notes

- Password verified with bcrypt (cost factor 12)
- JWT payload: `{ sub: userId, role, jti, iat, exp }`
- Rate limit: 5 failed attempts per IP per 15 minutes → 429
- Never log password or JWT in plaintext

## Dependencies

### Requires
- None (foundational story)

### Enables
- 002-jwt-validation
- 003-shareable-link-redirect

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Deactivated user account | 401 "Account deactivated" |
| SQL injection in email field | Safely escaped via Prisma parameterized queries |
| Empty email or password | 400 validation error before DB query |

## Out of Scope

- Self-registration (users created by Admin only)
- Password reset (future bolt)
- Social / SSO login (future bolt)
