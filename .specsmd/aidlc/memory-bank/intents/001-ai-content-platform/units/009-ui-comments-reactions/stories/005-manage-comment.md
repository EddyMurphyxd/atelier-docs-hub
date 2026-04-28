---
id: 005-manage-comment
unit: 009-ui-comments-reactions
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-23T00:00:00.000Z
assigned_bolt: 009-ui-comments-reactions
implemented: true
---

# Story: 005-manage-comment

## User Story

**As a** reviewer who posted a comment
**I want** to edit or delete my comment
**So that** I can correct mistakes or remove outdated feedback

## Acceptance Criteria

- [ ] **Given** I am the author of a comment, **When** I hover/tap the comment, **Then** I see Edit and Delete action buttons
- [ ] **Given** I click Edit, **When** the edit mode opens, **Then** the comment body is pre-filled in an inline editor; I can save or cancel
- [ ] **Given** I save my edit, **When** the API succeeds, **Then** the comment body updates in place and shows an "(edited)" label
- [ ] **Given** I click Delete, **When** I confirm the confirmation dialog, **Then** the comment is removed from the thread and the list refetches
- [ ] **Given** I am NOT the author of a comment, **When** I view that comment, **Then** no Edit or Delete buttons are visible

## Technical Notes

- Determine authorship by comparing `comment.userId` with JWT `sub` (decoded client-side from stored token)
- `PATCH /api/v1/content/:id/comments/:commentId` with `{ body: string }`
- `DELETE /api/v1/content/:id/comments/:commentId`
- Inline editor reuses the `CommentComposer` component in edit mode
- On delete: confirm dialog before API call (avoid accidental deletes)

## Dependencies

### Requires
- 003-comment-list (comments must be rendered to interact with)
- 004-post-comment (composer component reused for inline edit)

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Edit fails (API error) | Show toast; revert to original text |
| Delete a comment that has replies | Backend soft-deletes; UI shows "Comment deleted" placeholder, replies remain |
| User token expired mid-session | Edit/Delete returns 401; redirect to login |

## Out of Scope

- Admin delete of any comment (future moderation bolt)
- Comment history / revision log (future)
