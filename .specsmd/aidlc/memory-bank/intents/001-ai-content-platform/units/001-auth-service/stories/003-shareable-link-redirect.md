---
id: 003-shareable-link-redirect
unit: 001-auth-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 001-auth-service
implemented: false
---

# Story: 003-shareable-link-redirect

## User Story

**As a** user who receives a shareable content link
**I want** to be redirected to login and then back to the content
**So that** I can access shared content without manually navigating after login

## Acceptance Criteria

- [ ] **Given** I visit a shareable link while unauthenticated, **When** the page loads, **Then** I am redirected to `/login?redirect=<original-url>`
- [ ] **Given** I complete login successfully, **When** the JWT is issued, **Then** I am redirected to the original content URL
- [ ] **Given** the shareable link has expired, **When** I access it after login, **Then** I see a "Link expired" message
- [ ] **Given** I am already authenticated, **When** I visit a shareable link, **Then** I go directly to the content (no login redirect)

## Technical Notes

- `redirect` param stored in sessionStorage (not URL params on login page to avoid leaking in logs)
- Frontend handles the redirect logic post-JWT receipt
- Backend validates shareable link token on content access (403 if expired)

## Dependencies

### Requires
- 001-user-login

### Enables
- None (end of auth flow)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| redirect param points to external domain | Ignored, redirect to home page (open redirect prevention) |
| Shareable link token tampered | 403 on content access |

## Out of Scope

- Anonymous (unauthenticated) access to shareable links
