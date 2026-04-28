---
id: 001-search-page-route
unit: 015-conversational-search-ui
intent: 002-conversational-search
status: draft
priority: must
created: 2026-04-24T00:00:00Z
assigned_bolt: 015-conversational-search-ui
implemented: false
---

# Story: 001-search-page-route

## User Story

**As a** platform user
**I want** a dedicated search page at `/search`
**So that** I have a clear, focused place to search content conversationally

## Acceptance Criteria

- [ ] **Given** I navigate to `/search`, **When** the page loads, **Then** I see a search input field and an empty conversation panel
- [ ] **Given** I am not authenticated, **When** I navigate to `/search`, **Then** I am redirected to login (existing auth guard)
- [ ] **Given** I am on the browse page, **When** I click the search nav link, **Then** I am routed to `/search`
- [ ] **Given** the page loads, **When** rendered, **Then** the search input has keyboard focus automatically
- [ ] **Given** the page has no prior session, **When** rendered, **Then** a placeholder prompt is shown (e.g., "Ask anything — try 'Python scripts from last week'")

## Technical Notes

- Add `/search` route to React Router config
- Page component: `SearchPage.tsx` in `apps/frontend/src/pages/`
- Add "Search" link to nav bar (existing layout component)
- Auth guard: reuse existing `ProtectedRoute` wrapper
- Auto-focus: `useEffect` with `inputRef.current?.focus()`

## Dependencies

### Requires
- None (foundational UI story)

### Enables
- 002-submit-query-and-display-results
- 003-conversation-history-panel

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Direct URL navigation while unauthenticated | Redirect to `/login?redirect=/search` |
| Mobile viewport | Input and panel stack vertically, fully usable |

## Out of Scope

- Search page analytics / tracking
- URL-encoded query parameters for shareable searches
