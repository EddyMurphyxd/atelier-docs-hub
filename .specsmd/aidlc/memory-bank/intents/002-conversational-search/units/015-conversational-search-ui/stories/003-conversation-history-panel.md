---
id: 003-conversation-history-panel
unit: 015-conversational-search-ui
intent: 002-conversational-search
status: draft
priority: should
created: 2026-04-24T00:00:00Z
assigned_bolt: 015-conversational-search-ui
implemented: false
---

# Story: 003-conversation-history-panel

## User Story

**As a** platform user
**I want** to see all my previous queries and results in the current session
**So that** I can refer back to earlier results and understand how my search evolved

## Acceptance Criteria

- [ ] **Given** I have submitted multiple queries, **When** the page renders, **Then** all prior turns are displayed in chronological order (oldest at top, latest at bottom)
- [ ] **Given** a turn has results, **When** rendered, **Then** up to 3 content card previews are shown inline with a "Show all N results" expander
- [ ] **Given** I click "Show all N results", **When** expanded, **Then** all results for that turn are displayed
- [ ] **Given** a turn has a clarification, **When** rendered, **Then** an assistant message bubble shows the clarification text
- [ ] **Given** many turns accumulate, **When** a new turn is added, **Then** the panel scrolls to the bottom automatically

## Technical Notes

- Session state stored in `useReducer` — array of `ConversationTurn` objects
- Turn renders: user query bubble (right-aligned) + result section below (left-aligned assistant area)
- Inline preview: first 3 `ContentCard` items; remaining hidden behind expander `<details>` or state toggle
- Auto-scroll: `useEffect` with `bottomRef.current?.scrollIntoView({ behavior: 'smooth' })` on turns change
- History cleared on page refresh (no persistence) and via "New search" button (story 004)

## Dependencies

### Requires
- 002-submit-query-and-display-results (turns produced by query submission)

### Enables
- 004-new-search-and-load-more (clearing the history)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Single turn with 0 results | Show "No results found" message in assistant area |
| Turn with 100+ results | Show 3 previews, expander shows all on click |
| Very long user query | Wrap in bubble, no truncation |

## Out of Scope

- Persisting history across sessions (localStorage or server)
- Exporting conversation as text
