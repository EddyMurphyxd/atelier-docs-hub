---
id: 006-revoke-access
unit: 003-access-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 003-access-service
implemented: false
---

# Story: 006-revoke-access

## User Story

**As a** Creator or Admin
**I want** to revoke access grants and shareable links
**So that** I can immediately remove access when needed

## Acceptance Criteria

- [ ] **Given** I revoke a user/team grant, **When** the revoked user next requests the content, **Then** they receive 403
- [ ] **Given** I revoke a shareable link, **When** any user tries to use it, **Then** they receive 403
- [ ] **Given** I am a Reviewer, **When** I try to revoke access, **Then** 403 is returned
- [ ] **Given** revocation is processed, **When** the next request comes in, **Then** access is denied immediately (no caching delay)

## Technical Notes

- Revocation: soft delete (set `revokedAt` timestamp, filter in access checks)
- No caching of grants — access check always queries DB
- Idempotent: revoking an already-revoked grant is a no-op (200)

## Dependencies

### Requires
- 004-explicit-grant
- 005-shareable-link

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Revoke default team grant | Not supported — remove user from team instead |
| Revoke non-existent grant ID | 404 |

## Out of Scope

- Bulk revocation (future bolt)
