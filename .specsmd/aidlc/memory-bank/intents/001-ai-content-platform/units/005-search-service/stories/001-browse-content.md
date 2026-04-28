---
id: 001-browse-content
unit: 005-search-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 005-search-service
implemented: false
---

# Story: 001-browse-content

## User Story

**As a** platform user
**I want** to browse published content I have access to
**So that** I can discover AI-generated artifacts from my teams

## Acceptance Criteria

- [ ] **Given** I am authenticated, **When** I visit the browse page, **Then** I see published content accessible to me, sorted by date descending
- [ ] **Given** content is paginated, **When** I reach the end of the page, **Then** I can load more via cursor pagination
- [ ] **Given** I apply a filter (content type, author, tags, date range), **When** applied, **Then** results update to match the filter
- [ ] **Given** I have no accessible content, **When** I browse, **Then** I see an empty state message

## Technical Notes

- Cursor: composite of `(publishedAt, id)` encoded as base64
- Access filter: JOIN with grants/team memberships (from access-service logic)
- Filters applied as SQL WHERE clauses (not in-memory)
- Returns reaction counts + comment count per item

## Dependencies

### Requires
- 003-access-service: 007-access-check
- 002-content-service: 002-publish-content

### Enables
- 002-search-content

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Cursor from deleted content | Skip gracefully, return next valid page |
| All filters combined | All applied as AND conditions |

## Out of Scope

- Full-text search (separate story)
- Sorting by anything other than date (future bolt)
