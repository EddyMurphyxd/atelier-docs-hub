---
id: 002-manage-teams
unit: 003-access-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 003-access-service
implemented: false
---

# Story: 002-manage-teams

## User Story

**As an** Admin
**I want** to create teams and assign users to them
**So that** content can be shared with groups without per-user manual grants

## Acceptance Criteria

- [ ] **Given** I am an Admin, **When** I create a team with a name and initial members, **Then** the team is created and members assigned
- [ ] **Given** I am an Admin, **When** I add or remove a member from a team, **Then** the change takes effect immediately for content visibility
- [ ] **Given** a user is removed from a team, **When** they next request team-shared content, **Then** they receive 403
- [ ] **Given** I am not an Admin, **When** I try to create or modify a team, **Then** 403 is returned

## Technical Notes

- Team names must be unique within the org
- Team membership change is immediate (no caching)
- Example teams: "marketing", "dev-team-5", "product-team"

## Dependencies

### Requires
- 001-manage-users

### Enables
- 003-default-team-visibility
- 004-explicit-grant

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Delete team with existing content grants | Grants remain; content access via direct grants still works |
| Team with zero members | Allowed (empty team) |

## Out of Scope

- Nested teams / sub-groups (future bolt)
