---
id: 008-comment-author-email-display
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 008-comment-author-email-display

## User Story

**As a** viewer reading comments
**I want** to see the commenter's email address, not a UUID
**So that** I know which colleague left the comment

## Acceptance Criteria

- [ ] **Given** a comment with `authorEmail` present, **When** `CommentItem` renders, **Then** the author label shows the email address
- [ ] **Given** the current user's own comment, **When** rendered, **Then** it shows the user's own email (or "You" — consistent with existing behavior)
- [ ] **Given** `authorEmail` is missing (legacy comment before backend change), **When** rendered, **Then** it falls back to a shortened authorId or "Unknown"
- [ ] **Given** the frontend `Comment` type in shared types, **When** updated, **Then** `authorEmail?: string` is added

## Technical Notes

- Update `CommentItem.tsx` to display `comment.authorEmail ?? shortenId(comment.authorId)` as the author label
- Update the frontend `Comment` type (check `apps/frontend/src/shared/types.ts` or equivalent) to add `authorEmail?: string`
- Depends on `001-expose-author-email-on-comments` (backend) being deployed first OR being tested with mock data

## Dependencies

### Requires
- 001-expose-author-email-on-comments (backend unit — must be deployed or mocked)

### Enables
- N/A

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| `authorEmail` is null/undefined (legacy) | Falls back to "Unknown" or short ID |
| Email is very long | Truncated with ellipsis in UI |

## Out of Scope

- Avatar/profile picture
- Clickable author profile
