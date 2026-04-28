---
unit: 005-search-service
bolt: 005-search-service
stage: design
status: complete
updated: 2026-04-22T11:45:00Z
---

# Technical Design — Search Service

## Architecture Pattern

Hexagonal (Ports & Adapters) — same pattern as 001-auth-service, 002-content-service, 003-access-service. The Search BC is **read-only**: no use cases that mutate state, no domain events emitted, no aggregates persisted. Domain layer holds the `SearchService` and the `SearchRepository` port; the Prisma adapter is the only concrete infrastructure adapter.

The query is composed in SQL via `$queryRaw` so the access predicate, full-text similarity, sort, and keyset cursor compose into a single round trip — generalizing **ADR-001's single-query rule** from per-row checks to set-returning queries.

## Layer Structure

```text
┌─────────────────────────────────────────────────────────┐
│  API (Hono routes)                                      │
│  GET /api/v1/content                  (browse)          │
│  GET /api/v1/content/search?q=...     (full-text)       │
├─────────────────────────────────────────────────────────┤
│  Application (use cases)                                │
│  BrowseContentUseCase                                   │
│  SearchContentUseCase                                   │
├─────────────────────────────────────────────────────────┤
│  Domain                                                 │
│  SearchService                                          │
│  SearchQuery, SearchFilters, Cursor, Page<T> (VOs)      │
│  ISearchRepository (port)                               │
├─────────────────────────────────────────────────────────┤
│  Infrastructure                                         │
│  PrismaSearchRepository  ($queryRaw + parameterized)    │
└─────────────────────────────────────────────────────────┘
```

The existing creator-scoped `GET /api/v1/content` (currently `getContent.executeList(userId, …)`) is **superseded**: the route handler will delegate to `BrowseContentUseCase`, which returns access-filtered content (not just owner content). The old `executeList` use case remains as the legacy creator-scoped variant only if a frontend caller still relies on it; otherwise it is removed in Stage 4.

## API Design

All endpoints require `Authorization: Bearer <jwt>` (jwtMiddleware from 001-auth-service). Both endpoints are **role-agnostic** — Reviewers, Creators, and Admins all use them. The response set is filtered by the caller's identity, not by role.

### GET /api/v1/content (browse)

- **Role**: any authenticated user
- **Query params**:
  - `cursor?: string` — opaque base64 keyset cursor
  - `limit?: number` — 1–100, default 20
  - `kind?: ContentKind` — IMAGE | DOCUMENT | CODE | TEXT | MARKDOWN
  - `ownerId?: UUID`
  - `tags?: string` — comma-separated, max 10
  - `publishedAfter?: ISO8601`
  - `publishedBefore?: ISO8601`
- **Response 200**:
  ```json
  {
    "data": {
      "items": [{ "id": "...", "title": "...", "description": "...", "tags": ["..."], "kind": "IMAGE", "mimeType": "image/png", "sizeBytes": 12345, "ownerId": "...", "publishedAt": "ISO8601", "createdAt": "ISO8601", "updatedAt": "ISO8601" }],
      "nextCursor": "base64string|null"
    }
  }
  ```
- **Errors** (RFC 7807 `application/problem+json`):
  - 400 `/errors/validation` — invalid filter, invalid cursor, limit out of range
  - 401 `/errors/unauthenticated`

### GET /api/v1/content/search (full-text)

- **Role**: any authenticated user
- **Query params**: same as browse, plus required `q: string` (1–200 chars, trimmed)
- **Response 200**: same shape as browse, plus per-item `score: number` (∈ [0, 1] from `pg_trgm.similarity`).
- **Sort**: `score DESC, publishedAt DESC, id DESC`
- **Errors**: 400 (empty `q`, `q` over 200 chars, invalid filters/cursor), 401

### Why a separate `/search` path

Two endpoints, not one optional query param. Browse and search have different sort orders (`publishedAt DESC` vs `score DESC`), different response payloads (search adds `score`), and different cursor semantics (browse cursor is `(publishedAt, id)`; search cursor is `(score, publishedAt, id)`). Splitting them keeps each contract narrow and lets the OpenAPI spec stay precise.

## Data Model

No new tables. All work is **migration + indexes** over the existing `Content` table.

### Migration: `20260422_add_search_indexes`

```sql
-- pg_trgm is already enabled per packages/db/prisma/schema.prisma extensions.
-- We only add the index here.

CREATE INDEX IF NOT EXISTS content_search_trgm_idx
ON "Content"
USING GIN (
  (
    coalesce(title, '') || ' ' ||
    coalesce(description, '') || ' ' ||
    coalesce(array_to_string(tags, ' '), '')
  ) gin_trgm_ops
)
WHERE "publishedAt" IS NOT NULL;

-- Keyset pagination index — orders match the ORDER BY clause exactly.
CREATE INDEX IF NOT EXISTS content_published_keyset_idx
ON "Content" ("publishedAt" DESC, "id" DESC)
WHERE "publishedAt" IS NOT NULL;

-- Tag-overlap index for the `tags && $1` filter.
CREATE INDEX IF NOT EXISTS content_tags_gin_idx
ON "Content" USING GIN ("tags");
```

The partial-index predicate (`WHERE "publishedAt" IS NOT NULL`) keeps the index small — drafts never participate in search.

### Sample query — search with access predicate

```sql
WITH accessible AS (
  -- For non-admin callers; admins skip the CTE entirely.
  SELECT DISTINCT c."id"
  FROM "Content" c
  WHERE c."publishedAt" IS NOT NULL
    AND (
      c."ownerId" = $userId
      OR EXISTS (
        SELECT 1 FROM "ContentGrant" g
        WHERE g."contentId" = c."id"
          AND g."revokedAt" IS NULL
          AND (g."expiresAt" IS NULL OR g."expiresAt" > NOW())
          AND (
            (g."granteeType" = 'USER' AND g."granteeId" = $userId)
            OR (g."granteeType" = 'TEAM' AND g."granteeId" IN (
              SELECT tm."teamId" FROM "TeamMember" tm WHERE tm."userId" = $userId
            ))
          )
      )
    )
)
SELECT
  c."id", c."title", c."description", c."tags", c."kind",
  c."mimeType", c."sizeBytes", c."ownerId",
  c."publishedAt", c."createdAt", c."updatedAt",
  similarity(
    coalesce(c.title,'') || ' ' || coalesce(c.description,'') || ' ' || coalesce(array_to_string(c.tags,' '),''),
    $q
  ) AS score
FROM "Content" c
JOIN accessible a ON a."id" = c."id"
WHERE c."publishedAt" IS NOT NULL
  AND ($kind::text   IS NULL OR c."kind" = $kind::"ContentKind")
  AND ($ownerId::uuid IS NULL OR c."ownerId" = $ownerId)
  AND ($tags::text[] IS NULL OR c."tags" && $tags)
  AND ($publishedAfter::timestamptz  IS NULL OR c."publishedAt" >= $publishedAfter)
  AND ($publishedBefore::timestamptz IS NULL OR c."publishedAt" <= $publishedBefore)
  AND similarity(
        coalesce(c.title,'') || ' ' || coalesce(c.description,'') || ' ' || coalesce(array_to_string(c.tags,' '),''),
        $q
      ) > 0.1
  AND ($cursorScore::float IS NULL
       OR (similarity(...), c."publishedAt", c."id") < ($cursorScore, $cursorPublishedAt, $cursorId))
ORDER BY score DESC, c."publishedAt" DESC, c."id" DESC
LIMIT $limit + 1;
```

For **browse** the query is identical minus the `q`/`similarity`/`> 0.1` clauses, sort becomes `publishedAt DESC, id DESC`, and the cursor tuple is just `(publishedAt, id)`.

For **admin** callers the `accessible` CTE is dropped and the join with it becomes a no-op — the planner gets `WHERE publishedAt IS NOT NULL` with all the same filters and uses the partial keyset index directly.

### Cursor encoding

- Browse: `base64("{publishedAtISO}|{id}")`
- Search: `base64("{score:6dp}|{publishedAtISO}|{id}")`

Decoded values are bound as parameters; invalid cursors → 400 `/errors/validation`.

## Security Design

| Concern | Approach |
|---|---|
| **SQL injection** | Prisma `$queryRaw` with **named parameter bindings only**. No string interpolation of `q`, filters, or cursor values. The `tsquery`-style operators in `pg_trgm` accept any text safely. |
| **Access leakage** | Access CTE is the *only* filter that determines visibility. No "fast path" that bypasses it for non-admin callers. Unit + integration tests assert that a Reviewer cannot see drafts, cannot see content from other teams without a grant, and cannot see expired/revoked grants. |
| **Admin bypass** | Branch is at the application layer — `BrowseContentUseCase` / `SearchContentUseCase` choose the admin SQL or the access-filtered SQL based on `identity.role`. Two tested code paths, no implicit role logic in SQL. |
| **Filter enumeration** | `ownerId` filter is allowed (lets Reviewers list a specific creator's published content) but only returns *accessible* items, so it cannot be used to confirm existence of inaccessible content. |
| **Information disclosure via timing** | All searches go through the same query plan; access CTE always runs (even when no filters match). No early-exit paths that leak user data via response timing. |
| **Cursor tampering** | Cursors are decoded into typed parameters bound by Prisma. A tampered cursor produces a 400 (decode failure) or returns a valid empty page (no out-of-bounds rows possible). |
| **Logging** | Pino structured log per search: `{ requestId, userId, role, q?, filters, limit, cursor?, latencyMs, resultCount }`. Never log raw cursors that contain content IDs the caller doesn't otherwise see. |

## NFR Implementation

| NFR | Target | Approach |
|---|---|---|
| **Search p95 latency** | < 500ms on 100k items | Single `$queryRaw` round trip; `pg_trgm` GIN index on the concatenated text; partial index excludes drafts; keyset pagination (no `OFFSET`); `LIMIT $limit + 1` to detect "has more" without a `COUNT(*)`. |
| **Browse p95 latency** | < 200ms on 100k items | Partial keyset index `(publishedAt DESC, id DESC) WHERE publishedAt IS NOT NULL` is a perfect match for the `ORDER BY` + `WHERE` clauses. |
| **Access check correctness** | 100% — no test escape | Same UNION logic as `AccessChecker.canAccess` (ADR-001), expressed as a CTE. Property tests assert set equivalence: `search(q='', filters={}).items` ≡ `{c | accessChecker.canAccess(userId, c.id, role) === true}` for the published subset. |
| **Cursor stability** | Survive inserts and deletes | Keyset cursor on `(publishedAt, id)` is stable: new inserts with later `publishedAt` appear on page 1; deletes just shrink subsequent pages. No "duplicated row across pages" possible. |
| **Index bloat** | Partial indexes only | All three new indexes are `WHERE publishedAt IS NOT NULL` (or implicit on `tags`). On a 100k row table where ~70% are published, index size stays well within RDS t3.micro limits. |

## Integration Points

| Integration | Direction | Protocol | Notes |
|---|---|---|---|
| 001-auth-service | Inbound | Hono middleware | `jwtMiddleware` populates `c.get('identity')` with `{ userId, role }` |
| 003-access-service | Inbound (read model) | SQL CTE | Search re-implements the access predicate as a CTE; no use-case call. ADR-001 generalized. |
| 002-content-service | Inbound (read model) | SQL | Reads `Content` table directly; never calls Content use cases. |
| Prisma/RDS | Outbound | TCP/TLS, `$queryRaw` | All search SQL is parameterized raw SQL — Prisma's typed query builder cannot express `pg_trgm.similarity` or the keyset tuple comparison cleanly. |
| 007-frontend | Outbound | REST | Browse page replaces "my content" list; new search bar hits `/search`. |

## File Structure

```text
apps/backend/src/
  domain/search/
    services/
      search.service.ts            (orchestrates validate → repo → page)
    value-objects/
      search-query.ts
      search-filters.ts
      cursor.ts
      page.ts
    ports/
      search.repository.ts         (ISearchRepository)
    errors/
      index.ts                     (InvalidSearchQueryError, InvalidCursorError)
  application/search/
    browse-content.use-case.ts
    search-content.use-case.ts
  infrastructure/search/
    repositories/
      prisma-search.repository.ts
    composition-root.ts
  api/search/
    search.routes.ts               (mounted at /api/v1/content)

packages/db/prisma/migrations/
  20260422_add_search_indexes/
    migration.sql

apps/frontend/src/features/content/
  BrowsePage.tsx                   (modified: use new /content endpoint)
  SearchBar.tsx                    (new)
  useSearchContent.ts              (new react-query hook)
```

## Composition Wiring

```typescript
// infrastructure/search/composition-root.ts
export interface SearchDeps {
  routes: SearchRoutesDeps;
}

export function composeSearch(prisma: PrismaClient): SearchDeps {
  const repo = new PrismaSearchRepository(prisma);
  const service = new SearchService(repo);
  const browse = new BrowseContentUseCase(service);
  const search = new SearchContentUseCase(service);
  return { routes: { browse, search } };
}
```

`SearchRoutesDeps` is mounted at `/api/v1/content` *before* the existing content routes that own `GET /:id`, so wildcard route matching does not shadow `GET /search`. Mount order in `app.ts`:

```typescript
app.route('/api/v1/content', buildSearchRoutes(search.routes));   // /, /search
app.route('/api/v1/content', buildContentRoutes(content.routes));  // /:id, /upload, etc.
app.route('/api/v1/content', buildGrantRoutes(access.grants));     // /:id/grants, /:id/links
```

## Frontend Wiring (in scope for this bolt)

- `BrowsePage.tsx` switches its data source from `getMyContent()` to `getAllContent({ filters, cursor })`. The "Empty state — no content" copy is generalized from "You haven't uploaded anything" to "No content matches your filters."
- `SearchBar.tsx` is a controlled input with debounced (300ms) submission. Submitting calls `useSearchContent({ q, filters })` which hits `/api/v1/content/search`.
- Pagination control: "Load more" button uses `nextCursor` from the previous page's response. No total count surfaced (we never compute one — that's the NFR justification).
- Filter UI is **deferred to a follow-up** for this bolt; the API supports filters, the UI ships only the search bar + browse list. Reason: filter UI design is a separate UX problem; gating bolt completion on it would block backend value delivery.

## Story Coverage

- [x] **001-browse-content** — `GET /api/v1/content` with cursor + filters; access-filtered
- [x] **002-search-content** — `GET /api/v1/content/search?q=...` with `pg_trgm` ranking
- [x] **003-access-filtered-results** — Access CTE in both queries; admin bypass tested

## Out of Scope (deferred — Bedrock revisit)

- **004-nightly-embedding** — no Bedrock call, no `embedding` column write, no Lambda
- **005-related-content** — no `/content/:id/related` endpoint, no pgvector usage

The `embeddingPending` column already exists on `Content` (left over from earlier scaffolding) — we leave it untouched. When story 004 is revisited, the search projection adds an `embedding vector(1024)` column and an `embedding_ivfflat` index without disturbing the read shape defined here.
