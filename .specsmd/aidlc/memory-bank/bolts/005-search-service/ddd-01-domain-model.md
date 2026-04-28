---
unit: 005-search-service
bolt: 005-search-service
stage: model
status: complete
updated: 2026-04-22T11:10:00Z
---

# Static Model — Search Service

## Bounded Context

The **Search** context owns query-side reads of published content: browse (list), search (full-text), and access-filtered result composition. It does **not** own content creation, mutation, grants, or sharing — those remain in Content and Access. Search is a read model that joins Content + Access state through SQL, never through cross-context use-case calls (per ADR-001).

Bedrock-driven semantic features (nightly embedding, related-content panel) are **deferred** from this bolt and will be revisited.

## Domain Entities

| Entity | Properties | Business Rules |
|---|---|---|
| ContentRecord (read projection) | `id`, `title`, `description`, `tags`, `kind`, `mimeType`, `sizeBytes`, `ownerId`, `publishedAt`, `createdAt`, `updatedAt` | Only `publishedAt IS NOT NULL` items participate in search. The projection is read-only; Content remains the write authority. |

No new entities are introduced. Search composes a **read projection** over the existing `Content` table.

## Value Objects

| Value Object | Properties | Constraints |
|---|---|---|
| `SearchQuery` | `text: string` (1–200 chars, trimmed) | Empty/whitespace-only is invalid. Special characters are passed through to `pg_trgm` (no SQL injection: bound parameters only). |
| `SearchFilters` | `kind?: ContentKind`, `ownerId?: UUID`, `tags?: string[]` (max 10), `publishedAfter?: Date`, `publishedBefore?: Date` | All filters combine with AND. `tags` matches if **any** tag overlaps (`&&` array operator). Date range: inclusive bounds. |
| `Cursor` | base64(`publishedAt|id`) | Decoded to `(publishedAt, id)` tuple for keyset pagination: `WHERE (publishedAt, id) < (cursor.publishedAt, cursor.id)`. Invalid cursors are rejected with 400. |
| `Page<T>` | `items: T[]`, `nextCursor: string \| null` | `nextCursor` is null when fewer than `limit+1` rows are returned. |

## Aggregates

| Aggregate Root | Members | Invariants |
|---|---|---|
| (none) | — | Search is a read model. No mutating aggregates. |

The bolt does not introduce write aggregates. Existing Content / Access / Auth aggregates are consumed read-only.

## Domain Events

| Event | Trigger | Payload |
|---|---|---|
| (none in scope) | — | — |

`ContentEmbeddingPending` and `EmbeddingCompleted` would belong to story 004 — deferred.

## Domain Services

| Service | Operations | Dependencies |
|---|---|---|
| `SearchService` | `browse(identity, filters, cursor, limit)` → `Page<ContentRecord>`; `search(identity, query, filters, cursor, limit)` → `Page<ContentRecord>` | `SearchRepository` (read port). The service applies cursor encode/decode, validates inputs, and orchestrates a single repository call per request. |
| `AccessFilter` (composition rule, not a class) | Inline SQL fragment generated from caller `identity` | Encapsulates the same UNION logic as `AccessChecker` (ADR-001), but expressed as a CTE/subquery joined into the search query. Admin role short-circuits the filter (no JOIN). |

The `AccessFilter` is a *design rule*, not a runtime service: search queries embed the access predicate directly so a single round trip to Postgres returns access-filtered, paginated, ranked results. This is the explicit guidance from ADR-001 generalized from per-row checks to set-returning queries.

## Repository Interfaces

| Repository | Entity | Methods |
|---|---|---|
| `SearchRepository` (port) | `ContentRecord` | `browse(identity, filters, cursor, limit) → Promise<ContentRecord[]>`; `search(identity, query, filters, cursor, limit) → Promise<Array<{ record: ContentRecord; score: number }>>` |

Both methods accept `limit + 1` internally to detect "has more" without a second query. The Prisma adapter will use `$queryRaw` with parameterized SQL so the access predicate, `pg_trgm` similarity, and keyset pagination compose into one statement.

## Ubiquitous Language

| Term | Definition |
|---|---|
| **Browse** | Listing published, accessible content sorted by `publishedAt DESC, id DESC`. No text query. |
| **Search** | Same as browse, plus a `pg_trgm`-ranked text predicate over `title || description || tags`. |
| **Access filter** | The SQL predicate that limits results to content the caller owns OR has been granted (direct or via team) OR (admin → all). Same logic as `AccessChecker.canAccess`, expressed as set-returning SQL. |
| **Keyset cursor** | Composite `(publishedAt, id)` cursor encoded as base64. Stable under inserts; survives deleted rows (just returns the next valid page). |
| **Search projection** | The read shape returned by SearchRepository. Currently identical to `Content`, but conceptually a separate type so the read model can diverge (e.g., add reaction counts in story 004's neighborhood) without touching Content's write model. |
| **Similarity score** | `pg_trgm`'s `similarity(haystack, needle)` ∈ [0, 1]. Threshold `> 0.1` for ranking; `> 0.0` would include too many false positives at small DB sizes. |

## Story Coverage

- [x] **001-browse-content** — `SearchService.browse` + cursor + filters
- [x] **002-search-content** — `SearchService.search` + `pg_trgm` similarity ranking
- [x] **003-access-filtered-results** — `AccessFilter` design rule + admin bypass + single-query composition

## Out of Scope (deferred)

- **004-nightly-embedding** — Bedrock Titan Embed V2, EventBridge, Lambda
- **005-related-content** — pgvector cosine similarity, `/content/:id/related`

These remain in the unit brief; the search projection shape is defined in a way that adding an `embedding` column later does not require redesign.
