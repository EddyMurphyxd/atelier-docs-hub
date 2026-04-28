---
last_updated: 2026-04-22T11:55:00Z
total_decisions: 3
---

# Decision Index

This index tracks all Architecture Decision Records (ADRs) created during Construction bolts.
Use this to find relevant prior decisions when working on related features.

## How to Use

**For Agents**: Scan the "Read when" fields below to identify decisions relevant to your current task. Before implementing new features, check if existing ADRs constrain or guide your approach. Load the full ADR for matching entries.

**For Humans**: Browse decisions chronologically or search for keywords. Each entry links to the full ADR with complete context, alternatives considered, and consequences.

---

## Decisions

### ADR-001: Single SQL Union Query for Access Check
- **Status**: accepted
- **Date**: 2026-04-21
- **Bolt**: 003-access-service (access-service)
- **Path**: `bolts/003-access-service/adr-001-single-query-access-check.md`
- **Summary**: The access check must evaluate three grant paths (direct user, team membership, shareable link) within a < 10ms latency target. Use a single `$queryRaw` SQL UNION ALL with `LIMIT 1` instead of three separate Prisma ORM queries.
- **Read when**: Implementing or modifying access control checks, content visibility logic, `canAccess`/`requireContentAccess` middleware, or any endpoint that needs to verify a user's right to view a content item

### ADR-002: Use `pg_trgm` for Full-Text Search
- **Status**: accepted
- **Date**: 2026-04-22
- **Bolt**: 005-search-service (search-service)
- **Path**: `bolts/005-search-service/adr-002-pgtrgm-over-tsvector.md`
- **Summary**: Full-text search over published content requires p95 < 500ms with typo tolerance on a 100k-item corpus. Use `pg_trgm` GIN index with `similarity() > 0.1` instead of `tsvector` (more setup, worse fit on short fields) or an external engine (Elasticsearch/OpenSearch/Meilisearch — defer until concrete quality or scale signals fire).
- **Read when**: Implementing or tuning content search, adjusting search ranking, evaluating whether to migrate to a dedicated search engine (Elasticsearch, OpenSearch, Meilisearch, Typesense), or designing a new read endpoint that needs free-text matching

### ADR-003: Two Endpoints for Browse and Search
- **Status**: accepted
- **Date**: 2026-04-22
- **Bolt**: 005-search-service (search-service)
- **Path**: `bolts/005-search-service/adr-003-two-endpoints-browse-search.md`
- **Summary**: Browse and search differ in sort order, cursor tuple, and response shape. Expose `GET /api/v1/content` (browse) and `GET /api/v1/content/search` (search) as two endpoints with disjoint contracts instead of one endpoint with optional `q?`. Mirrors how the future MCP server (bolt 006) will expose them as two distinct tools.
- **Read when**: Adding new read endpoints to the Search BC, designing MCP tools for content discovery, registering new content routes (mount order matters — search before `/:id`), or considering merging the browse and search endpoints

---

## 2026-04-23T00:00:00Z - Status Sync

**Triggered by**: analyze-context integrity check (master-agent activation)

| Artifact | Old Status | New Status | Reason |
|----------|------------|------------|--------|
| units/001-auth-service/unit-brief.md | draft | complete | Bolt 001 complete |
| units/003-access-service/unit-brief.md | draft | complete | Bolt 003 complete |
| units/004-interaction-service/unit-brief.md | draft | complete | Bolt 004 complete |
| units/005-search-service/unit-brief.md | draft | complete | Bolt 005 complete |
| units/006-mcp-server/unit-brief.md | draft | complete | Bolt 006 complete |
| intents/001-ai-content-platform/requirements.md | in-progress | complete | All 8 bolts complete |
