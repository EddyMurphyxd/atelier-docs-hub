---
id: 003-hybrid-search-ranking
unit: 014-conversational-search-service
intent: 002-conversational-search
status: draft
priority: must
created: 2026-04-24T00:00:00Z
assigned_bolt: 014-conversational-search-service
implemented: false
---

# Story: 003-hybrid-search-ranking

## User Story

**As a** platform user
**I want** search results ranked by relevance, not just recency
**So that** the most semantically relevant content surfaces first

## Acceptance Criteria

- [ ] **Given** ExtractedFilters with keywords, **When** hybrid search runs, **Then** results are scored with combined pg_trgm text score + pgvector cosine similarity
- [ ] **Given** a keyword-only query, **When** no matching vectors exist, **Then** pg_trgm results are returned without vector component (no error)
- [ ] **Given** results from hybrid search, **When** returned to caller, **Then** top 10 are returned ordered by descending hybrid score
- [ ] **Given** cursor provided for pagination, **When** next page requested, **Then** next 10 results are returned correctly
- [ ] **Given** ExtractedFilters include `contentType`, `authorName`, `dateRange`, **When** applied, **Then** SQL WHERE clauses filter results before ranking

## Technical Notes

- Hybrid score formula: `0.6 * trgm_score + 0.4 * (1 - cosine_distance)` (weights tunable via constants)
- Reuses existing pgvector embeddings in `content_embeddings` table (no new writes)
- Prisma `$queryRaw` for combined pg_trgm + pgvector SQL query
- Cursor pagination: composite `(score DESC, contentId)` for stable ordering
- Filters applied as SQL WHERE before scoring (not post-filter)

## Dependencies

### Requires
- 002-llm-query-parsing (provides ExtractedFilters)

### Enables
- 001-conversational-search-endpoint (final ranked list)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| No results match filters | Return empty array, no error |
| pgvector extension unavailable | Log warning, fall back to pg_trgm only |
| contentType filter value not in enum | HTTP 400 from Zod validation upstream |

## Out of Scope

- Updating or generating embeddings (owned by 005-search-service nightly job)
- Re-ranking with a second LLM pass
