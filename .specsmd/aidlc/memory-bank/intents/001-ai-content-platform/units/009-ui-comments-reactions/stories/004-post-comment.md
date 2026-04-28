---
id: 004-post-comment
unit: 009-ui-comments-reactions
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-23T00:00:00.000Z
assigned_bolt: 009-ui-comments-reactions
implemented: true
---

# Story: 004-post-comment

## User Story

**As a** reviewer
**I want** to post a comment or reply on a content item
**So that** I can share feedback or ask questions in context

## Acceptance Criteria

- [ ] **Given** I am on the content detail page, **When** I type in the comment composer and click "Post", **Then** my comment appears at the bottom of the thread without a page reload
- [ ] **Given** I click "Reply" on an existing comment, **When** the composer opens, **Then** it is pre-populated with a reply context indicator ("Replying to @author") and the posted comment appears nested under the parent
- [ ] **Given** I click the preview tab in the composer, **When** I have typed markdown, **Then** it renders formatted output correctly
- [ ] **Given** I submit an empty comment, **When** I click "Post", **Then** the button is disabled and no API call is made
- [ ] **Given** the API call succeeds, **When** the comment is posted, **Then** the comment list refetches and the composer clears

## Technical Notes

- `POST /api/v1/content/:id/comments` with body `{ body: string, parentId?: string }`
- Use TanStack Query `useMutation`; on success call `queryClient.invalidateQueries(['comments', contentId])`
- Composer: textarea with tab-switching Write / Preview (markdown preview using same `marked` + DOMPurify pipeline)
- "Post" button disabled when `body.trim() === ''`

## Dependencies

### Requires
- 003-comment-list (thread to append into)

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Network error on post | Show toast error; composer text preserved so user doesn't lose input |
| Concurrent reply to same comment | Both appear; order by `createdAt` |
| Pasting large amount of text | No character limit for v1 (backend may enforce 10k chars) |

## Out of Scope

- File attachments in comments (future)
- @mention autocomplete (future)
