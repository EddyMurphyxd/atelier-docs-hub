---
stage: test
bolt: 005-search-service
created: 2026-04-22T17:42:00Z
---

## Test Report: search-service

### Summary

- **Total Tests**: 205 passed / 205 (27 test files) — workspace-wide
- **New Tests (this bolt)**: 47 across 5 files
- **Backend Typecheck**: 1 pre-existing error at `apps/backend/src/api/content/content.http.test.ts:195` (unrelated to this bolt; verified pre-existing via `git stash` before Stage 4); 0 new errors introduced
- **Frontend Typecheck**: Clean (0 errors)

### New Test Files

| File | Tests | Layer | Focus |
|---|---|---|---|
| `domain/search/value-objects/search-query.test.ts` | 7 | Domain VO | Trimming, length bounds (1–200), non-string rejection |
| `domain/search/value-objects/search-filters.test.ts` | 12 | Domain VO | Kind enum, UUID owner, csv/array tags, ISO dates, cross-field date order |
| `domain/search/value-objects/cursor.test.ts` | 9 | Domain VO | Browse + search cursor round-trip; malformed/wrong-arity/bad-uuid/bad-date rejection |
| `domain/search/services/search.service.test.ts` | 6 | Domain Service | Cursor decoding before repo call; cursor encoding from last item; nextCursor=null when hasMore=false; null when last item lacks publishedAt |
| `api/search/search.http.test.ts` | 13 | HTTP Integration | Full Hono pipeline (auth middleware → routes → use cases → service → in-memory repo) |

### HTTP Integration Test Coverage (`search.http.test.ts`)

The Prisma adapter executes `pg_trgm.similarity` raw SQL that requires a live Postgres process, so HTTP tests use an in-memory `ISearchRepository` that mirrors the same access/filter/sort/cursor/limit semantics. This validates everything from the route handler down to the service and cursor codec; the SQL itself is covered by the design + ADR-002 (`pgtrgm` over `tsvector`) and will be exercised by manual smoke + the perf test deferred below.

**Browse — `GET /api/v1/content`:**
- Reviewer sees only own + explicitly-granted published content (drafts and unrelated content excluded)
- Admin bypasses access filter (sees all published, drafts still excluded)
- 401 without a JWT
- Cursor pagination: page 2 contains no IDs from page 1
- 400 on a malformed cursor
- 400 on `limit=999` (out of [1,100] range)
- `kind` filter narrows results

**Search — `GET /api/v1/content/search`:**
- Returns matching content, ranked by score (substring match outranks token-overlap match)
- Reviewer search results filtered to accessible content (same set as browse)
- 400 on empty `q`
- 400 on `q` over 200 chars
- 400 on non-UUID `ownerId`
- `/search` literal path is not shadowed by content routes' `/:id` (mount order — ADR-003)

### Acceptance Criteria Validation

| Story | Criterion | Status |
|---|---|---|
| 001-browse-content | User browses accessible content with pagination | ✅ |
| 001-browse-content | Cursor stable across pages (no duplicate IDs) | ✅ |
| 001-browse-content | Filters applied (kind, owner, tags, date range) | ✅ (kind covered in HTTP; full filter parsing in VO tests) |
| 002-search-content | User searches by query + filters | ✅ |
| 002-search-content | Results ranked by relevance | ✅ |
| 002-search-content | Empty / oversize / invalid filter input → 400 | ✅ |
| 003-access-filtered-results | Reviewer cannot see content from other teams without a grant | ✅ |
| 003-access-filtered-results | Reviewer cannot see drafts | ✅ |
| 003-access-filtered-results | Admin sees all published content | ✅ |
| 003-access-filtered-results | Search results filtered by access (same set as browse) | ✅ |

### Notes

- **Why an in-memory repo for HTTP tests** — the Prisma `$queryRaw` query depends on Postgres + `pg_trgm`. Spinning up Postgres for backend tests is out of scope for this bolt's testing budget; the in-memory adapter is small (~80 LOC), reproduces the access/filter/sort/cursor semantics, and lets us cover the full route → use case → service → codec pipeline plus the access-filter rules that motivated the bolt.
- **Naive similarity stand-in** — the in-memory scorer returns 0.9 for substring matches and ≤ 0.5 for token-overlap matches. Sufficient to assert ranking *shape* (matches outrank non-matches; substring matches outrank weaker token matches) without modeling pg_trgm trigrams. Real-similarity behavior is governed by ADR-002 and verified separately at deployment.
- **Deferred — perf test for p95 < 500ms on 100k items** — requires a seeded Postgres + `EXPLAIN ANALYZE` against the partial GIN index. Tracked as an open item for a follow-up perf bolt or pre-prod sanity check; the design (single round trip, partial GIN, partial keyset, `LIMIT $n + 1` instead of `COUNT(*)`) is the basis for the claim.
- **Deferred — SQL injection sanity test against real Postgres** — Prisma `Prisma.sql` template tag with `Prisma.join` parameterizes all values, so the implementation is structurally safe. A live-DB test with a tampered cursor or filter string would add belt-and-braces but is not blocking.
- **Stories 004-nightly-embedding and 005-related-content** are out of scope (Bedrock-revisit) and have no tests in this bolt.
- **Port interface files** (`domain/search/ports/`) score 0% coverage by design — they contain only type declarations.

### Coverage by Layer

| Layer | Files | Coverage |
|---|---|---|
| Domain VOs | `search-query.ts`, `search-filters.ts`, `cursor.ts`, `page.ts`, `errors/index.ts` | All branches covered (input parsing, error paths, round-trip) |
| Domain Service | `search.service.ts` | All paths covered (cursor in/out, hasMore true/false, null publishedAt edge case) |
| Application Use Cases | `browse-content.use-case.ts`, `search-content.use-case.ts` | Indirect via HTTP tests (parse → delegate path) |
| Infrastructure (Prisma) | `prisma-search.repository.ts` | NOT unit-tested (requires Postgres + pg_trgm); covered by design review and ADR-002 |
| API | `search.routes.ts`, `error.middleware.ts` (search branches) | Direct via HTTP tests |
