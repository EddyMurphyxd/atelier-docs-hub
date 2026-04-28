---
id: 002-reaction-toggle
unit: 009-ui-comments-reactions
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-23T00:00:00.000Z
assigned_bolt: 009-ui-comments-reactions
implemented: true
---

# Story: 002-reaction-toggle

## User Story

**As a** reviewer
**I want** to click an emoji to react to content (or remove my reaction)
**So that** I can express my sentiment without leaving a comment

## Acceptance Criteria

- [ ] **Given** I have no active reaction, **When** I click an emoji, **Then** the count increments immediately (optimistic) and my click is highlighted
- [ ] **Given** I already reacted with 😍, **When** I click 👍, **Then** 😍 count decrements, 👍 count increments, and 👍 is now highlighted
- [ ] **Given** I already reacted with 😍, **When** I click 😍 again, **Then** my reaction is removed and 😍 count decrements
- [ ] **Given** the API call fails, **When** the mutation settles, **Then** the UI rolls back to the pre-click state and shows a toast error
- [ ] **Given** I am not logged in, **When** I try to click, **Then** I am redirected to login with a return URL

## Technical Notes

- `POST /api/v1/content/:id/reactions` with body `{ type: 'LOVE'|'OK'|'QUESTIONS' }` — backend upserts
- Use TanStack Query `useMutation` with `onMutate` optimistic update + `onError` rollback
- Debounce rapid clicks (300ms) to avoid duplicate requests
- Toast on error: use existing toast component from bolt 007 UI

## Dependencies

### Requires
- 001-reactions-bar (renders the bar being interacted with)

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Rapid double-click | Debounced; only one request sent |
| Concurrent click from two tabs | Last write wins (server upsert); counts reconcile on next refetch |
| 429 rate limit from API | Show toast "Too many requests, please slow down" |

## Out of Scope

- Anonymous reactions (platform requires login per NFR)
