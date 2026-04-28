---
id: 005-shareable-link
unit: 003-access-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 003-access-service
implemented: false
---

# Story: 005-shareable-link

## User Story

**As a** Creator
**I want** to generate a time-limited shareable link for a content item
**So that** I can share it with authenticated users who aren't in my teams

## Acceptance Criteria

- [ ] **Given** I am a Creator, **When** I generate a shareable link with an expiry (1h/24h/7d/custom), **Then** a unique link is returned
- [ ] **Given** an authenticated user visits the link before expiry, **When** they access it, **Then** they can view the content
- [ ] **Given** an unauthenticated user visits the link, **When** they access it, **Then** they are redirected to login and then back to the content
- [ ] **Given** the link expiry has passed, **When** any user visits it, **Then** they receive "Link expired" (403)
- [ ] **Given** I am a Reviewer, **When** I try to generate a shareable link, **Then** 403 is returned

## Technical Notes

- Token: 32-byte cryptographically random (crypto.randomBytes), base64url encoded
- Token stored hashed in RDS (`ShareableLink.tokenHash`)
- Link format: `https://platform.example.com/s/{token}`
- Expiry options: 1h, 24h, 7d, custom datetime

## Dependencies

### Requires
- 004-explicit-grant

### Enables
- 007-access-check (shareable link token is one of the access paths)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Creator generates 100 links for same content | All valid; no limit in v1 |
| Custom expiry in the past | 400 validation error |

## Out of Scope

- Password-protected links
- Anonymous (unauthenticated) link access
