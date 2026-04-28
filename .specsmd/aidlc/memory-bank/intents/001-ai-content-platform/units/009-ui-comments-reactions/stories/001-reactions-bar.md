---
id: 001-reactions-bar
unit: 009-ui-comments-reactions
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-23T00:00:00.000Z
assigned_bolt: 009-ui-comments-reactions
implemented: true
---

# Story: 001-reactions-bar

## User Story

**As a** reviewer
**I want** to see the reaction counts for a content item on its detail page
**So that** I know how my peers feel about the content before engaging

## Acceptance Criteria

- [ ] **Given** I open a content detail page, **When** the page loads, **Then** I see three emoji buttons (😍 Love it / 👍 Looks OK / ❓ Got Questions) with their aggregate counts
- [ ] **Given** I have already reacted, **When** the page loads, **Then** my active reaction button is visually highlighted
- [ ] **Given** the API returns an error, **When** the page loads, **Then** the reactions bar shows a neutral state (counts as `—`) and does not crash the page
- [ ] **Given** there are zero reactions, **When** the page loads, **Then** counts display as `0` for each type

## Technical Notes

- `GET /api/v1/content/:id/reactions` returns `{ LOVE: n, OK: n, QUESTIONS: n, userReaction: 'LOVE'|'OK'|'QUESTIONS'|null }`
- Use TanStack Query `useQuery` with key `['reactions', contentId]`
- `ReactionsBar` is a standalone component placed above the `CommentThread` on Content Detail page

## Dependencies

### Requires
- None (reads from stable API)

### Enables
- 002-reaction-toggle (toggles update the same query cache)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Content not accessible to user | API returns 403; reactions bar hidden, page shows access error |
| Very large counts (10k+) | Display abbreviated (e.g. `10.2k`) |
| Network timeout | Show stale cached counts; retry silently |

## Out of Scope

- Animated transitions on count change (nice-to-have v2)
- Per-user breakdown of who reacted
