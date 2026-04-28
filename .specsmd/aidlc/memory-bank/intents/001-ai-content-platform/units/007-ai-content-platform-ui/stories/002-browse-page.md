---
id: 002-browse-page
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 007-ai-content-platform-ui
implemented: true
---

# Story: 002-browse-page

## User Story

**As a** platform user
**I want** to browse accessible content in a gallery or list view
**So that** I can discover AI-generated artifacts from my teams

## Acceptance Criteria

- [ ] **Given** I am authenticated, **When** I visit the home page, **Then** I see a grid/list of content cards sorted by date descending
- [ ] **Given** I apply filters (type, author, tags, date), **When** applied, **Then** the content list updates without full page reload
- [ ] **Given** I reach the bottom of the list, **When** there is more content, **Then** a "Load more" button or infinite scroll fetches the next page
- [ ] **Given** I have no accessible content, **When** the page loads, **Then** I see a friendly empty state

## Technical Notes

- Content card shows: thumbnail/icon, title, author, date, reaction counts, comment count
- TanStack Query for data fetching and cache
- Filters as URL query params (bookmarkable/shareable filter state)
- Grid view (default) and list view toggle

## Dependencies

### Requires
- 001-login-page
- 005-search-service: 001-browse-content

### Enables
- 003-content-detail-page

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Very long title on card | Truncated with ellipsis |
| Content with no reactions yet | Shows 0 counts, not hidden |

## Out of Scope

- Sorting by reactions/comments (future bolt)
