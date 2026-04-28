---
id: 001-react-to-content
unit: 004-interaction-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 004-interaction-service
implemented: false
---

# Story: 001-react-to-content

## User Story

**As a** user with access to content
**I want** to react to content with an emoji (😍 / 👍 / ❓)
**So that** I can express my sentiment quickly without writing a comment

## Acceptance Criteria

- [ ] **Given** I have access to content, **When** I click a reaction emoji, **Then** my reaction is saved and the count updates immediately
- [ ] **Given** I already have a reaction, **When** I click a different emoji, **Then** my previous reaction is replaced (not added)
- [ ] **Given** I click my current active reaction again, **When** processed, **Then** my reaction is removed (toggle off)
- [ ] **Given** I do not have access to content, **When** I try to react, **Then** 403 is returned

## Technical Notes

- Upsert: `INSERT INTO reactions ... ON CONFLICT (contentId, userId) DO UPDATE SET type = $type`
- Reaction types: LOVE, OK, QUESTIONS (maps to 😍, 👍, ❓)
- Toggle: if same type submitted, delete the reaction

## Dependencies

### Requires
- 003-access-service: 007-access-check

### Enables
- 002-reaction-counts

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| React to own content | Allowed |
| React to unpublished content | 403 (not accessible) |

## Out of Scope

- Reaction notifications
- Reaction history/audit log
