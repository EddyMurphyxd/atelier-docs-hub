---
id: 005-related-content
unit: 005-search-service
intent: 001-ai-content-platform
status: draft
priority: should
created: 2026-04-20T00:00:00Z
assigned_bolt: 005-search-service
implemented: false
---

# Story: 005-related-content

## User Story

**As a** user viewing a content item
**I want** to see semantically related content in a "Related Content" panel
**So that** I can discover connected artifacts without manual searching

## Acceptance Criteria

- [ ] **Given** a content item has an embedding vector, **When** I open its detail page, **Then** I see a "Related Content" panel with 3–5 similar items
- [ ] **Given** related content is shown, **When** displayed, **Then** only items I have access to appear
- [ ] **Given** a content item has no embedding yet (embeddingPending), **When** I view it, **Then** the related panel is hidden or shows "Semantic relations coming soon"
- [ ] **Given** the MCP `search_content` tool is called, **When** results returned, **Then** related suggestions are included in the response

## Technical Notes

- pgvector query: `ORDER BY embedding <=> $queryVector LIMIT 5` (cosine distance)
- Access filter applied to related results (same as browse)
- IVFFlat index: `CREATE INDEX ON content_items USING ivfflat (embedding vector_cosine_ops) WITH (lists = 100)`
- Related content API: `GET /api/v1/content/:id/related`

## Dependencies

### Requires
- 004-nightly-embedding (vectors must exist)
- 003-access-filtered-results (access filter applied to related results)

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Fewer than 3 related items pass access filter | Show however many are accessible (0 is valid) |
| All related items are by same author | Show them (no diversity enforcement in v1) |

## Out of Scope

- Manual curation of related content
- Cross-intent related content (future bolt)
