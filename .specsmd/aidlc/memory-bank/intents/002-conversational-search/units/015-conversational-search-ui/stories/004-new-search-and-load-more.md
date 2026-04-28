---
id: 004-new-search-and-load-more
unit: 015-conversational-search-ui
intent: 002-conversational-search
status: draft
priority: must
created: 2026-04-24T00:00:00Z
assigned_bolt: 015-conversational-search-ui
implemented: false
---

# Story: 004-new-search-and-load-more

## User Story

**As a** platform user
**I want** to start a fresh search or load more results within a turn
**So that** I have full control over my search session and can explore beyond the first page

## Acceptance Criteria

- [ ] **Given** I click "New search", **When** confirmed (or immediately if no dialog), **Then** conversation history is cleared and input is reset to empty
- [ ] **Given** a turn has more than 10 results, **When** rendered, **Then** a "Load more" button appears below the result cards for that turn
- [ ] **Given** I click "Load more", **When** request completes, **Then** the next 10 results are appended to that turn's result list
- [ ] **Given** "Load more" is in-flight, **When** rendered, **Then** the button shows a loading state and is disabled
- [ ] **Given** all results are loaded, **When** rendered, **Then** "Load more" button is hidden for that turn

## Technical Notes

- "New search" button: top-right of the conversation panel; calls `dispatch({ type: 'CLEAR_SESSION' })`
- No confirmation dialog at MVP — instant clear
- "Load more": passes `cursor` from previous response to `POST /api/search/conversational`
- Cursor is stored per-turn in React state: `turn.nextCursor`
- When `nextCursor` is null, hide "Load more"
- Load more appends results to existing turn; does NOT add a new conversation turn

## Dependencies

### Requires
- 002-submit-query-and-display-results (produces cursored result turns)
- 003-conversation-history-panel (renders per-turn load more controls)

### Enables
- None (terminal story for this unit)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Load more returns 0 additional results | Hide "Load more", show no change to card list |
| Network error on load more | Show inline error below cards, button re-enabled |
| New search clicked during load more in-flight | Cancel in-flight request, clear session |

## Out of Scope

- Infinite scroll auto-load (explicit button click only)
- Per-turn "back to top" navigation
