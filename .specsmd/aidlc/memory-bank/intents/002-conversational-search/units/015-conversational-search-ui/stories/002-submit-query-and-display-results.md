---
id: 002-submit-query-and-display-results
unit: 015-conversational-search-ui
intent: 002-conversational-search
status: draft
priority: must
created: 2026-04-24T00:00:00Z
assigned_bolt: 015-conversational-search-ui
implemented: false
---

# Story: 002-submit-query-and-display-results

## User Story

**As a** platform user
**I want** to type a natural language query and see relevant content cards
**So that** I can find what I'm looking for without knowing filter syntax

## Acceptance Criteria

- [ ] **Given** I type a query and press Enter or click Submit, **When** the request is in-flight, **Then** a loading indicator is shown and the input is disabled
- [ ] **Given** the API returns results, **When** rendered, **Then** each result displays as a content card (title, type, author, date) matching browse page style
- [ ] **Given** the API returns a `clarification`, **When** rendered, **Then** an assistant bubble shows the clarification text and no result cards are shown for that turn
- [ ] **Given** the API returns `fallback: true`, **When** rendered, **Then** a notice banner reads "AI search unavailable — showing text search results"
- [ ] **Given** results are shown, **When** I click a result card, **Then** I navigate to the content detail page

## Technical Notes

- POST to `/api/search/conversational` with `{ query, sessionContext }`
- Session context: array of prior `ConversationTurn` objects from React state
- Loading state: disable input + show spinner in submit button
- Reuse `ContentCard` component from 007-ai-content-platform-ui
- `fallback: true` in response → render `<FallbackNotice />` banner above results

## Dependencies

### Requires
- 001-search-page-route (page must exist)
- 014-conversational-search-service bolt complete (API available)

### Enables
- 003-conversation-history-panel (turns accumulate in state)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| API returns empty results array | Show "No results found" message in conversation turn |
| Network error / timeout | Show error message in conversation turn, input re-enabled |
| Query submitted while previous in-flight | Ignore duplicate submission (disable input) |

## Out of Scope

- Streaming results (all-at-once response only)
- Inline content preview modal
