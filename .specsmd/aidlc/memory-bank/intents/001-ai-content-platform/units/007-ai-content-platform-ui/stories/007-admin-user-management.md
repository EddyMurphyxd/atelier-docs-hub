---
id: 007-admin-user-management
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 007-ai-content-platform-ui
implemented: true
---

# Story: 007-admin-user-management

## User Story

**As an** Admin
**I want** to create users, assign roles, and deactivate accounts
**So that** I control who has access to the platform

## Acceptance Criteria

- [ ] **Given** I am an Admin, **When** I navigate to Admin > Users, **Then** I see a list of all users with name, email, role, and status
- [ ] **Given** I click "Create User", **When** I enter email, name, and role, **Then** the user is created with a temporary password
- [ ] **Given** I click "Deactivate" on a user, **When** confirmed, **Then** the user is deactivated and cannot log in
- [ ] **Given** I change a user's role, **When** saved, **Then** the new role takes effect on their next request

## Technical Notes

- Admin section: `/admin/users` route, guarded by Admin role
- User list: searchable by email/name, filterable by role and status
- Temporary password displayed once after creation (copy to clipboard)

## Dependencies

### Requires
- 001-login-page
- 003-access-service: 001-manage-users

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Admin tries to deactivate own account | Blocked with error message |
| Deactivated user has active sessions | Sessions invalidated immediately |

## Out of Scope

- Password reset flow (future bolt)
- Bulk user import (future bolt)
