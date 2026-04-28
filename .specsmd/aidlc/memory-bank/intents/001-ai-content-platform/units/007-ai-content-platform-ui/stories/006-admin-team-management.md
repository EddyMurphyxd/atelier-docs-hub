---
id: 006-admin-team-management
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 007-ai-content-platform-ui
implemented: true
---

# Story: 006-admin-team-management

## User Story

**As an** Admin
**I want** to create teams and manage their members
**So that** content sharing defaults work correctly for the organization

## Acceptance Criteria

- [ ] **Given** I am an Admin, **When** I navigate to Admin > Teams, **Then** I see a list of all teams with member counts
- [ ] **Given** I click "Create Team", **When** I enter a name and add members, **Then** the team is created
- [ ] **Given** I open a team, **When** I add or remove a member, **Then** the change takes effect immediately
- [ ] **Given** I am not an Admin, **When** I try to access the Teams admin page, **Then** I am redirected (role-based routing)

## Technical Notes

- Admin section: `/admin/teams` route, guarded by role check
- Member search: typeahead user search
- Team list: sortable by name, filterable

## Dependencies

### Requires
- 001-login-page
- 003-access-service: 002-manage-teams

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Team name already exists | Inline error "Team name already taken" |
| Remove all members from team | Allowed (empty team valid) |

## Out of Scope

- Team deletion (future bolt — need to handle existing grants)
