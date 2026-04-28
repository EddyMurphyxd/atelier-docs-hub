---
bolt: 005-search-service
created: 2026-04-22T11:55:00Z
status: accepted
superseded_by: null
---

# ADR-003: Two Endpoints (Browse + Search) Instead of One

## Context

The Search BC must serve two read patterns:

- **Browse** — list published, accessible content sorted by recency (`publishedAt DESC`). No text query.
- **Search** — same, but ranked by relevance to a text query `q`.

The "obvious" design is one endpoint with `q` as an optional query parameter:

```http
GET /api/v1/content?q=&kind=&cursor=&limit=
```

We are choosing to split this into two:

```http
GET /api/v1/content              # browse
GET /api/v1/content/search?q=... # search
```

This decision affects the HTTP contract, the OpenAPI spec, the frontend hook layer, and the future MCP tool surface (bolt 006).

## Decision

Expose browse and search as two distinct endpoints with disjoint contracts:

- `GET /api/v1/content` — sort `publishedAt DESC, id DESC`; cursor tuple `(publishedAt, id)`; response item shape excludes `score`.
- `GET /api/v1/content/search?q=...` — `q` is required (1–200 chars); sort `score DESC, publishedAt DESC, id DESC`; cursor tuple `(score, publishedAt, id)`; response items include `score`.

Both endpoints share the same filter parameters (`kind`, `ownerId`, `tags`, `publishedAfter`, `publishedBefore`) and both delegate to the same `SearchService` in the application layer.

## Rationale

| Dimension | One endpoint with `q?` | Two endpoints |
|---|---|---|
| **Sort order** | Silently changes based on `q?` presence — surprising; or exposed via `sort=` that's only valid in one mode | Each endpoint has one explicit sort, documented in OpenAPI |
| **Cursor compatibility** | Browse cursor invalidates on `q` typed — client gets a 400 mid-flow | Cursor lifetime scoped to its endpoint — no cross-mode invalidation |
| **Response shape** | Discriminated union (`score?: number`) — worse DX in TypeScript clients | Two concrete types — one per operation, mirrors OpenAPI cleanly |
| **Caching** | Mixed cacheability — search is high-cardinality (one cache entry per `q`), browse is low-cardinality (cacheable per-user) | Separate cache policies per route — CDN/proxy can target browse only |
| **Metrics & SLOs** | Latency dashboard mixes both; can't set distinct SLO targets | Browse < 200ms, Search < 500ms — separate p95 alerts |
| **MCP tool surface (bolt 006)** | One tool with optional `q` — blurry boundary, harder for the model to choose | Two tools (`browse_content`, `search_content`) — model picks one based on intent |
| **Empty-`q` failure mode** | Risk: empty `q` silently returns 100% of content as a "no filter" path | Impossible — `/search` requires non-empty `q`, returns 400 otherwise |

### Why the MCP surface matters even now

Bolt 006 (MCP server) is downstream of this bolt. MCP tools work best when each tool has **one purpose, one contract**. The Anthropic and CoPilot guidance for tool design is unanimous on this: a tool with optional, mode-changing parameters confuses the LLM's tool-selection step. If we ship one HTTP endpoint, the MCP server will *still* expose two tools — but now those tools have duplicated translation logic instead of mirroring HTTP routes 1:1. Splitting at the HTTP layer keeps the MCP layer trivial.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| One endpoint, `q?` optional | One route, one schema | Sort/cursor/response shape all mode-dependent; empty-`q` footgun; MCP surface duplicates logic | Defers complexity to clients and MCP layer instead of resolving it at HTTP boundary |
| One endpoint with `mode=browse\|search` | Explicit mode | Verbose; same disjoint-contract problem just renamed; doesn't fix cursor incompatibility | Solves nothing one-endpoint design didn't already solve worse |
| GraphQL with two query fields | Native discrimination of two operations | Whole new transport for a REST codebase; out of scope | Inappropriate scope |
| `POST /search` with body | Avoids URL-length limits on long `q` | Breaks REST conventions; loses CDN caching; `q` ≤ 200 chars makes URL length non-issue | No real benefit |

## Consequences

### Positive

- HTTP contracts are precise — each endpoint has one purpose, one sort, one cursor format
- OpenAPI spec is clean — no discriminated unions in responses
- Client hooks (`useBrowseContent`, `useSearchContent`) map 1:1 to backend endpoints
- MCP tools (`browse_content`, `search_content`) map 1:1 to HTTP routes
- Distinct SLO targets per endpoint, distinct caching policies, distinct alerts
- The "empty `q` returns everything" footgun is structurally impossible

### Negative

- Two route handlers to register, document, and test (~30% duplicated validation/error mapping)
- Mitigated: both delegate to one `SearchService.execute(...)`; duplication is at the route boundary, not the domain
- A frontend that wants "browse, but search-as-you-type" must call different endpoints — small awkwardness at the URL layer, but the React hooks would be separate either way
- Mount order in `app.ts` becomes load-bearing: `/search` must be registered before `/:id` to avoid wildcard shadowing — added to the technical design doc

### Risks

- **Drift between the two endpoints.** Filters added to one but not the other become an inconsistency. **Mitigation:** both use the same `SearchFilters` value object; integration tests exercise both endpoints against the same filter matrix.
- **Cursor confusion in clients.** A client could mistakenly send a search cursor to browse. **Mitigation:** cursor decode validates the tuple shape; mismatched cursor → 400 with a clear `/errors/validation` payload.

## Related

- **Stories**: 001-browse-content, 002-search-content
- **Standards**: Reinforces the "narrow HTTP contracts" pattern — same instinct as ADR-001's preference for explicit single-purpose queries
- **Previous ADRs**: None directly; orthogonal to ADR-001 and ADR-002
- **Downstream impact**: bolt 006-mcp-server (tool surface mirrors HTTP routes), bolt 007-frontend (separate React-Query hooks per endpoint)
