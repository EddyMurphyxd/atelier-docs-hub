---
id: 004-manage-comment
unit: 004-interaction-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 004-interaction-service
implemented: false
---

# Story: 004-manage-comment

## User Story

**As a** comment author or Admin
**I want** to edit or delete my comments
**So that** I can correct mistakes or remove outdated feedback

## Acceptance Criteria

- [ ] **Given** I am the comment author, **When** I edit my comment, **Then** the updated content is saved and an "edited" indicator shown
- [ ] **Given** I am the comment author, **When** I delete my comment, **Then** it is soft-deleted and shows "Comment deleted" in thread
- [ ] **Given** I am an Admin, **When** I delete any comment, **Then** it is soft-deleted
- [ ] **Given** I am not the author and not Admin, **When** I try to edit or delete, **Then** 403 is returned

## Technical Notes

- Edit: updates `body` and `updatedAt`, sets `isEdited: true`
- Delete: sets `deletedAt`, body replaced with null in response (shown as "Comment deleted")
- Replies to deleted comments remain visible
- Markdown re-sanitized on edit

## Dependencies

### Requires
- 003-add-comment

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Edit deleted comment | 404 |
| Delete comment with replies | Soft delete only; replies remain |

## Out of Scope

- Edit history / version tracking (future bolt)
