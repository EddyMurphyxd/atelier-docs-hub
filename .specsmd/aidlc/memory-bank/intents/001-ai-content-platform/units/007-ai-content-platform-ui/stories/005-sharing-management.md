---
id: 005-sharing-management
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 007-ai-content-platform-ui
implemented: true
---

# Story: 005-sharing-management

## User Story

**As a** Creator
**I want** to manage who has access to my content
**So that** I can share it with the right people and revoke access when needed

## Acceptance Criteria

- [ ] **Given** I am on the content detail page, **When** I click "Share", **Then** I see a sharing panel with current grants
- [ ] **Given** I search for a user or team, **When** I select them and grant access, **Then** they appear in the grants list
- [ ] **Given** I set an optional expiry on a grant, **When** saved, **Then** the expiry is shown in the grants list
- [ ] **Given** I click "Generate link", **When** I select an expiry option (1h/24h/7d/custom), **Then** a shareable link is copied to clipboard
- [ ] **Given** I click revoke on a grant, **When** confirmed, **Then** the grant is removed and the grantee loses access

## Technical Notes

- Sharing panel as a slide-over or modal
- User/team search: typeahead with debounce (300ms)
- Copy to clipboard via `navigator.clipboard.writeText`
- Grant list shows: grantee name, type (user/team), expiry, revoke button

## Dependencies

### Requires
- 003-content-detail-page
- 003-access-service: 004-explicit-grant
- 003-access-service: 005-shareable-link
- 003-access-service: 006-revoke-access

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Clipboard API not available | Show link in text field for manual copy |
| Revoking last grant (only creator has access) | Allowed — creator always retains access |

## Out of Scope

- Bulk sharing (multiple content items)
