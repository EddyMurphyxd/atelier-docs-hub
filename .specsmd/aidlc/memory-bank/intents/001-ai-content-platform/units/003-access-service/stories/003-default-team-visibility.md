---
id: 003-default-team-visibility
unit: 003-access-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 003-access-service
implemented: false
---

# Story: 003-default-team-visibility

## User Story

**As a** Creator
**I want** my published content to be automatically visible to my teams
**So that** I don't need to manually grant access to every team member on every upload

## Acceptance Criteria

- [ ] **Given** I publish content, **When** publish completes, **Then** a ContentGrant is created for each team I belong to
- [ ] **Given** a team member visits the browse page, **When** content is published by a creator in their shared team, **Then** it appears in their browse results
- [ ] **Given** I belong to no teams, **When** I publish content, **Then** content is only visible to me (no auto-grants)
- [ ] **Given** I am added to a new team after publishing, **When** I browse, **Then** existing content from that team's creators is visible to me

## Technical Notes

- Called by content-service `publishContent` handler
- Creates `ContentGrant` records with `granteeType: TEAM` for each of creator's teams
- Team membership check at browse time (not cached)

## Dependencies

### Requires
- 002-manage-teams

### Enables
- 007-access-check

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Creator belongs to 10 teams | 10 team grants created atomically on publish |

## Out of Scope

- Org-wide "share with everyone" option (could be a future team called "all-staff")
