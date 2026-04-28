---
id: 008-role-based-ui
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 007-ai-content-platform-ui
implemented: true
---

# Story: 008-role-based-ui

## User Story

**As a** platform user
**I want** the UI to show only actions I am permitted to perform
**So that** the interface is not confusing for non-technical users

## Acceptance Criteria

- [ ] **Given** I am a Reviewer, **When** I browse content, **Then** I do not see Upload, Share, or Admin navigation items
- [ ] **Given** I am a Creator, **When** I view content detail, **Then** I see Upload and Share buttons but not Admin menu
- [ ] **Given** I am an Admin, **When** I use the app, **Then** I see all actions including Admin navigation
- [ ] **Given** a Reviewer navigates directly to `/upload`, **When** the route loads, **Then** they are redirected to home

## Technical Notes

- Role stored in JWT payload, parsed client-side for UI rendering
- React Router protected routes: `<RoleRoute allowedRoles={['creator', 'admin']}>`
- Never rely solely on client-side role hiding for security — backend enforces all permissions
- Role context: React context providing `{ role, can: (action) => boolean }`

## Dependencies

### Requires
- 001-login-page (role available after JWT parse)

### Enables
- All other pages (role-based rendering applied globally)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| JWT role changes (Admin demoted) | Next page load reflects new role (no live update needed) |
| Role not in JWT | Treated as Reviewer (most restrictive default) |

## Out of Scope

- Fine-grained permission UI (e.g. per-content creator controls visible to non-creators)
