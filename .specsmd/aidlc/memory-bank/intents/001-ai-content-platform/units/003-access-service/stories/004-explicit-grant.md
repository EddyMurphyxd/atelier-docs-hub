---
id: 004-explicit-grant
unit: 003-access-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 003-access-service
implemented: false
---

# Story: 004-explicit-grant

## User Story

**As a** Creator or Admin
**I want** to grant access to specific users or teams for a content item
**So that** I can share content beyond my default team visibility

## Acceptance Criteria

- [ ] **Given** I am a Creator, **When** I grant access to a specific user, **Then** that user can view the content item
- [ ] **Given** I am a Creator, **When** I grant access to a team, **Then** all current members of that team can view the content
- [ ] **Given** I set an expiry date on a grant, **When** the expiry passes, **Then** the grantee loses access automatically
- [ ] **Given** I am a Reviewer, **When** I try to grant access, **Then** 403 is returned

## Technical Notes

- `ContentGrant` granteeType: USER or TEAM
- Expiry checked at query time: `WHERE expiresAt IS NULL OR expiresAt > NOW()`
- Grant is idempotent: re-granting same user/team updates expiresAt

## Dependencies

### Requires
- 002-manage-teams
- 003-default-team-visibility

### Enables
- 007-access-check

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Grant to non-existent user | 404 |
| Grant with past expiry date | 400 "Expiry must be in the future" |

## Out of Scope

- Bulk grant (multiple content items at once) — future bolt
