---
id: 001-login-page
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 007-ai-content-platform-ui
implemented: true
---

# Story: 001-login-page

## User Story

**As a** platform user
**I want** a clean login page
**So that** I can authenticate and access the platform

## Acceptance Criteria

- [ ] **Given** I visit the app unauthenticated, **When** the page loads, **Then** I am redirected to `/login`
- [ ] **Given** I enter valid credentials, **When** I submit, **Then** I receive a JWT, it is stored, and I am redirected to home (or original URL)
- [ ] **Given** I enter invalid credentials, **When** I submit, **Then** I see an inline error message
- [ ] **Given** I visit a shareable link unauthenticated, **When** redirected to login, **Then** after login I am sent back to the original content URL

## Technical Notes

- Store JWT in httpOnly cookie or localStorage (align with auth-service decision)
- `redirect` param preserved in sessionStorage during login flow
- Form validation client-side (email format, non-empty password) before API call
- Polished design: professional appearance, not prototype

## Dependencies

### Requires
- 001-auth-service: 001-user-login

### Enables
- All other pages (require authentication)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Already authenticated user visits /login | Redirect to home |
| Network error on submit | Show "Connection error, try again" |

## Out of Scope

- Forgot password link (future bolt)
- SSO button (future bolt)
