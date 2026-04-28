---
unit: 015-conversational-search-ui
unit_type: frontend
default_bolt_type: simple-construction-bolt
intent: 002-conversational-search
phase: inception
status: planned
created: 2026-04-24T00:00:00Z
updated: 2026-04-24T00:00:00Z
---

# Unit Brief: Conversational Search UI

## Purpose

Provides the dedicated `/search` page — a chat-style interface where users type natural language queries, see conversation history, and browse ranked content cards. Maintains client-side session context for multi-turn refinement.

## Scope

### In Scope
- `/search` route and page component
- Chat-style input field with submit action
- Conversation history panel (user query bubbles + result sets + assistant clarification bubbles)
- Content result cards (matching browse page card component)
- "Load more" pagination within a turn (next 10 results)
- "New search" action to clear session
- Inline previews (up to 3 cards per turn) + "Show all" expander
- Fallback notice when LLM is unavailable (plain search mode indicator)

### Out of Scope
- Backend search logic (owned by 014-conversational-search-service)
- Server-side session persistence
- Embedding or vector operations
- Access management UI

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-1 | Conversational search UI page with chat-like input | Must |
| FR-5 | Conversation history panel per session | Should |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| SearchSession | Client-side conversation state | turns: ConversationTurn[], active: boolean |
| ConversationTurn | One rendered exchange | query, results[], clarification?, timestamp |
| ResultCard | Content card displayed per result | contentId, title, type, author, date |

### Key Operations
| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| submitQuery | Send query + session context to API | query, sessionContext | ConversationTurn |
| clearSession | Reset conversation history | — | empty session |
| loadMore | Fetch next page of results for a turn | turnId, cursor | ResultCard[] |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 4 |
| Must Have | 3 |
| Should Have | 1 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-search-page-route | Dedicated /search page renders with chat input | Must | Planned |
| 002-submit-query-and-display-results | User submits NL query and sees ranked result cards | Must | Planned |
| 003-conversation-history-panel | Turn history scrollable upward with query + result previews | Should | Planned |
| 004-new-search-and-load-more | Clear session and load more results within a turn | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 014-conversational-search-service | Provides `/api/search/conversational` endpoint |
| 007-ai-content-platform-ui | Shared layout, content card component, auth context |

### Depended By
| Unit | Reason |
|------|--------|
| — | — |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| — | Client-side only | — |

---

## Technical Context

### Suggested Technology
- React + Vite (existing frontend stack)
- Shared `ContentCard` component from 007-ai-content-platform-ui
- `useState` / `useReducer` for client-side session context (no server storage)
- `fetch` / existing API client for `POST /api/search/conversational`
- TailwindCSS for chat bubble styling (existing)

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| 014-conversational-search-service | API | REST POST /api/search/conversational |
| 007-ai-content-platform-ui | Shared component | React component import |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| Session context | Browser memory (useState) | ~10 turns max per session | Cleared on refresh |

---

## Constraints

- Session context stored in React state only — no localStorage, no server calls for session
- Must reuse existing `ContentCard` component (no duplicate card implementations)
- Must show fallback notice when API indicates LLM unavailable

---

## Success Criteria

### Functional
- [ ] `/search` route renders chat input and empty history state
- [ ] Submitting a query renders result cards in conversation panel
- [ ] Follow-up query sends prior turns as session context
- [ ] "New search" clears all history and resets state
- [ ] "Load more" fetches next 10 results for a given turn

### Non-Functional
- [ ] UI renders query result within 4s end-to-end (backend latency bound)

### Quality
- [ ] All acceptance criteria met
- [ ] Shared components not duplicated

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 015-conversational-search-ui | simple-construction-bolt | 001, 002, 003, 004 | Full search UI: route, input, results, history |
