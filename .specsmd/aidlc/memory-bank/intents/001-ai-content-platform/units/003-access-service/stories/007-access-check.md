---
id: 007-access-check
unit: 003-access-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 003-access-service
implemented: false
---

# Story: 007-access-check

## User Story

**As a** backend service
**I want** a reusable access check function
**So that** every content request enforces visibility rules consistently

## Acceptance Criteria

- [ ] **Given** a userId and contentId, **When** `checkAccess` is called, **Then** it returns true if user has access via: team grant, direct grant, valid shareable link, or is the creator/admin
- [ ] **Given** no matching grant exists or all grants are expired/revoked, **When** `checkAccess` is called, **Then** it returns false
- [ ] **Given** checkAccess returns false, **When** a protected endpoint uses it, **Then** 403 is returned to the client
- [ ] **Given** an Admin user, **When** `checkAccess` is called for any content, **Then** it always returns true

## Technical Notes

- Implemented as shared Hono middleware: `requireContentAccess(contentId)`
- Single SQL query joining grants, team memberships, shareable links
- Admin role bypasses all grant checks
- Used by: content-service (preview), interaction-service (react/comment), search-service (browse)

## Dependencies

### Requires
- 003-default-team-visibility
- 004-explicit-grant
- 005-shareable-link
- 006-revoke-access

### Enables
- All content-facing endpoints across all units

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Content creator accesses own unpublished content | True (creator always has access) |
| User has both team grant and direct grant | True (union, not intersection) |
| Shareable link used but user not authenticated | Handled by auth middleware first (401 before access check) |

## Out of Scope

- Row-level security at DB level (handled at application layer for v1)
