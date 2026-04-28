---
id: 001-manage-users
unit: 003-access-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 003-access-service
implemented: false
---

# Story: 001-manage-users

## User Story

**As an** Admin
**I want** to create, assign roles to, and deactivate users
**So that** only authorized team members can access the platform

## Acceptance Criteria

- [ ] **Given** I am an Admin, **When** I create a user with email and role, **Then** the user account is created and a welcome email is noted (email sending out of scope)
- [ ] **Given** I am an Admin, **When** I deactivate a user, **Then** their active sessions are invalidated and they cannot log in
- [ ] **Given** I am not an Admin, **When** I try to create or deactivate a user, **Then** 403 is returned
- [ ] **Given** an email already exists, **When** I try to create a user with that email, **Then** 409 is returned

## Technical Notes

- Initial password set by Admin, communicated out-of-band (email sending out of scope v1)
- Deactivation sets `isActive: false`; login check validates this flag
- Roles: Admin, Creator, Reviewer

## Dependencies

### Requires
- None (foundational)

### Enables
- 002-manage-teams (users must exist to be assigned to teams)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Admin tries to deactivate themselves | 400 "Cannot deactivate own account" |
| Deactivated user's content | Content remains, ownership unchanged |

## Out of Scope

- Email sending / welcome email (future bolt)
- Self-registration
