---
id: 015-conversational-search-ui
unit: 015-conversational-search-ui
intent: 002-conversational-search
type: simple-construction-bolt
status: planned
stories:
  - 001-search-page-route
  - 002-submit-query-and-display-results
  - 003-conversation-history-panel
  - 004-new-search-and-load-more
created: 2026-04-24T00:00:00Z
started: null
completed: null
current_stage: null
stages_completed: []

requires_bolts: [014-conversational-search-service]
enables_bolts: []
requires_units: [014-conversational-search-service, 007-ai-content-platform-ui]
blocks: false

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 1
---

# Bolt: 015-conversational-search-ui

## Overview

Frontend implementation of the conversational search page: the `/search` route, chat-style input, result card rendering, conversation history panel, session management (new search / load more).

## Objective

Deliver a polished, accessible `/search` page that makes conversational AI search feel natural — users type in plain language, see results appear as content cards in a conversation timeline, and can refine or reset their session at any time.

## Stories Included

- **001-search-page-route**: `/search` route, nav link, auth guard, auto-focus (Must)
- **002-submit-query-and-display-results**: Query submission, result cards, clarification + fallback rendering (Must)
- **003-conversation-history-panel**: Multi-turn history, inline previews, auto-scroll (Should)
- **004-new-search-and-load-more**: Session clear and paginated load more (Must)

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Component tree design, state shape, API integration contract → `implementation-plan.md`
- [ ] **2. Implement**: `SearchPage.tsx`, `ConversationPanel.tsx`, `SearchInput.tsx`, session reducer, API integration
- [ ] **3. Test**: Component tests for each story's acceptance criteria → `test-walkthrough.md`

## Dependencies

### Requires
- **014-conversational-search-service** (bolt complete): `POST /api/search/conversational` endpoint available
- **007-ai-content-platform-ui** (complete): `ContentCard` shared component and layout

### Enables
- None (terminal bolt for this intent)

## Success Criteria

- [ ] `/search` route renders and is accessible from nav
- [ ] Query submission shows results as content cards
- [ ] Conversation history displays all prior turns in session
- [ ] "New search" clears session; "Load more" appends next page
- [ ] Fallback notice renders when `fallback: true` in response
- [ ] All acceptance criteria pass across 4 stories

## Notes

- `blocks: true` — this bolt cannot start until 014-conversational-search-service is complete
- Reuse `ContentCard` from existing UI; do not duplicate component
- Session state in `useReducer` — no localStorage, no server persistence
