---
id: 003-comment-list
unit: 009-ui-comments-reactions
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-23T00:00:00.000Z
assigned_bolt: 009-ui-comments-reactions
implemented: true
---

# Story: 003-comment-list

## User Story

**As a** reviewer
**I want** to read all comments on a content item in a threaded view
**So that** I can follow the conversation and context behind each reply

## Acceptance Criteria

- [ ] **Given** a content item has top-level comments, **When** I view the detail page, **Then** comments appear in chronological order with author name and relative timestamp
- [ ] **Given** a comment has replies, **When** I view the thread, **Then** replies are visually indented under their parent comment
- [ ] **Given** a comment body contains markdown, **When** rendered, **Then** it displays formatted text (bold, code, links) — sanitized, no XSS
- [ ] **Given** there are more than 20 comments, **When** I scroll to the bottom, **Then** older comments load via "Load more" button (cursor-based)
- [ ] **Given** there are no comments, **When** I view the panel, **Then** I see an empty state message "No comments yet. Be the first!"

## Technical Notes

- `GET /api/v1/content/:id/comments?cursor=&limit=20` returns flat list with `parentId`
- Build tree client-side: group by `parentId`, nest replies under parents (max 2 levels for v1)
- Use `marked` + `DOMPurify` for markdown render — install if not already in frontend package
- Relative timestamps via `date-fns` `formatDistanceToNow`

## Dependencies

### Requires
- None (read-only display)

### Enables
- 004-post-comment (composer appears below list)
- 005-manage-comment (edit/delete controls on each CommentItem)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Reply to deleted parent comment | Show "Comment deleted" placeholder; replies still visible |
| Markdown with `<script>` tag | DOMPurify strips it; rendered safely |
| Very long comment (5000+ chars) | Render with scrollable container, no layout break |

## Out of Scope

- Real-time updates (new comments auto-appear) — polling on window focus acceptable for v1
- Deeply nested threads beyond 2 levels
