---
id: 002-search-content
unit: 005-search-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 005-search-service
implemented: false
---

# Story: 002-search-content

## User Story

**As a** platform user
**I want** to search content by keyword
**So that** I can quickly find specific artifacts without browsing

## Acceptance Criteria

- [ ] **Given** I enter a search query, **When** submitted, **Then** results matching title, description, or tags are returned within 500ms p95
- [ ] **Given** search results are returned, **When** displayed, **Then** only content I have access to is shown
- [ ] **Given** no results match the query, **When** displayed, **Then** I see "No results found" with a suggestion to broaden search
- [ ] **Given** I combine search with filters, **When** applied, **Then** both query and filters are applied as AND conditions

## Technical Notes

- pg_trgm GIN index on `title || ' ' || description || ' ' || array_to_string(tags, ' ')`
- Query: `WHERE similarity(search_vector, $query) > 0.3` or `WHERE search_vector ILIKE '%$query%'`
- Access filter applied before returning results
- Results ranked by similarity score descending

## Dependencies

### Requires
- 001-browse-content
- 003-access-filtered-results

### Enables
- 005-related-content (search_content MCP tool includes related suggestions)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Query with special characters | Sanitized, no SQL injection |
| Very short query (1 char) | Return results or suggest longer query |
| Search across 100k items | p95 < 500ms with GIN index |

## Out of Scope

- Semantic / vector search (handled by FR-9 related content, not full-text search)
