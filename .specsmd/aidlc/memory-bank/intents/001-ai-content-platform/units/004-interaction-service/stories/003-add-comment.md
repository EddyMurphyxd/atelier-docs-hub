---
id: 003-add-comment
unit: 004-interaction-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 004-interaction-service
implemented: false
---

# Story: 003-add-comment

## User Story

**As a** user with access to content
**I want** to add a comment or reply to an existing comment
**So that** I can share structured feedback and have threaded discussions

## Acceptance Criteria

- [ ] **Given** I have access to content, **When** I submit a comment, **Then** it appears in the comments thread with my name and timestamp
- [ ] **Given** I reply to an existing comment, **When** submitted, **Then** the reply appears nested under the parent comment
- [ ] **Given** my comment contains markdown, **When** displayed, **Then** it is rendered as formatted HTML (sanitized)
- [ ] **Given** I submit an empty comment, **When** validated, **Then** 400 is returned
- [ ] **Given** I do not have access to content, **When** I try to comment, **Then** 403 is returned

## Technical Notes

- `parentId` is nullable: null = top-level comment, set = reply
- Markdown rendered server-side with sanitization (no XSS): use `marked` + `DOMPurify` equivalent
- Max comment length: 5000 characters
- Threaded fetch: top-level comments with their replies (max 2 levels for v1)

## Dependencies

### Requires
- 003-access-service: 007-access-check

### Enables
- 004-manage-comment

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Reply to a reply (3rd level) | Stored as reply to parent (flattened to 2 levels) |
| Comment with XSS payload | Sanitized, stored safe HTML |
| parentId points to comment on different content | 400 validation error |

## Out of Scope

- @mentions / notifications
- Comment reactions
- Rich text editor (markdown only)
