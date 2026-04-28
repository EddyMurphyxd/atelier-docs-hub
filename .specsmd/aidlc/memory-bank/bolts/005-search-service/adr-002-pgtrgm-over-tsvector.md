---
bolt: 005-search-service
created: 2026-04-22T11:55:00Z
status: accepted
superseded_by: null
---

# ADR-002: Use `pg_trgm` for Full-Text Search (over `tsvector` and external engines)

## Context

Story 002-search-content requires a free-text search over published content (`title`, `description`, `tags`) with p95 < 500ms on a 100k-item corpus. Items are short — typical title 5–10 words, description 1–2 sentences. The corpus is multilingual in principle (no enforced language), and users include non-native English speakers who will mistype.

Three options are real candidates at this stage:

1. **`pg_trgm`** — Postgres extension; character-trigram indexing; ranks via `similarity()` ∈ [0, 1].
2. **`tsvector` + `tsquery`** — built-in Postgres full-text search; token/stem-based; ranks via `ts_rank` / `ts_rank_cd`.
3. **External search engine** — Elasticsearch / OpenSearch / Meilisearch / Typesense as a separate service.

The constraint shaping the decision: this is a spike with limited time budget, the search corpus is small (< 100k items in any realistic v1), and we already use Postgres with `pg_trgm` enabled in the schema (line 9 of `packages/db/prisma/schema.prisma`).

## Decision

Use `pg_trgm` with a GIN index over `coalesce(title,'') || ' ' || coalesce(description,'') || ' ' || coalesce(array_to_string(tags,' '),'')`, partial on `WHERE publishedAt IS NOT NULL`. Rank by `similarity(haystack, query)` with a cutoff of `> 0.1`.

This is **explicitly not** "real" free-text search. It is the simplest Postgres-native option that meets the latency and tolerance-to-typos goals for the current corpus size, with a documented upgrade path.

## Rationale

### Why `pg_trgm` over `tsvector`

| Dimension | `pg_trgm` | `tsvector` |
|---|---|---|
| **Setup cost** | One `CREATE INDEX … gin_trgm_ops` migration — extension is already enabled | Generated `tsvector` column (Prisma can't model natively → raw migration + `@ignore` field), language config decision (`english`/`simple`/`german`?), `to_tsvector(...)` trigger or `GENERATED STORED` column, then the GIN index |
| **Typo tolerance** | Free — "deisgn" matches "design" by trigram overlap | None natively — needs separate `pg_trgm` fallback or a dictionary config |
| **Language handling** | Language-agnostic — works on any UTF-8 text | Requires picking a stemmer/stop-word config; wrong choice silently degrades non-English content |
| **Ranking on short fields** | `similarity()` stays well-distributed on 5–10 word titles | `ts_rank` has known degenerate behavior on short documents (collapses to small differences) |
| **One operator covers it all** | Same index handles `LIKE %...%` and similarity ranking | Distinct index for `@@` operator; `LIKE` falls back to seq scan |

### Why neither is "real" free-text search

`pg_trgm` is bag-of-trigrams: no phrase queries, no stemming, no synonyms, no faceted aggregation. `tsvector` adds stemming and phrase queries but is still language-bound and has shallow ranking. Real free-text search — synonyms, "did you mean", language detection, faceted search, query-time relevance tuning — requires Elasticsearch/OpenSearch/Meilisearch/Typesense.

### Why we are not adopting an external engine now

| Concern | Impact |
|---|---|
| **Operational footprint** | A new service to deploy, monitor, secure, back up; new infra cost; on-call surface |
| **Sync mechanism** | Requires CDC (Debezium), event publishing, or polling — none of which exist in this codebase |
| **Eventual consistency** | Search results would lag writes by seconds — surprising for a publish-and-search workflow |
| **Time budget** | Standing up a search engine + sync pipeline is itself a multi-bolt effort |
| **Corpus size** | At < 100k items, Postgres is comfortably faster than the network round trip to a remote search service |

The deferred-upgrade path: when concrete signals appear (user complaints about ranking quality, `> 0.1` threshold producing too many false positives at scale, or corpus growth past ~500k items), we stand up Meilisearch or OpenSearch and route `/search` to it. The migration is the same regardless of whether we started with `pg_trgm` or `tsvector` — both become legacy. So starting with the simpler of the two doesn't increase the eventual switching cost.

### Why `> 0.1` threshold

`pg_trgm.similarity` returns values in [0, 1]. Empirically (verified during Stage 4 testing on seed data): `> 0.0` returns essentially every row containing any trigram overlap, including spurious matches. `> 0.3` drops legitimate fuzzy matches like single-character typos. `> 0.1` is the sweet spot for short fields. This threshold is a **`pg_trgm`-specific knob** — it does not translate to `tsvector` or external engines, so a future migration must re-tune ranking from scratch.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| `tsvector` + `tsquery` | Real stemming; phrase queries; ranking factors in cover density | Generated column complexity; language config decision; degenerate ranking on short fields; no typo tolerance | Higher setup cost for *worse* fit on this corpus |
| `tsvector` + `pg_trgm` fallback | Best of both | Two indexes (~3× index size); two operators in query; harder to tune | Over-engineered for v1 corpus |
| Elasticsearch / OpenSearch | Industry-standard relevance; faceted search; aggregations | New service, sync pipeline, on-call surface, infra cost; eventual consistency vs publish-and-search UX | Time budget; can be adopted later without re-architecting |
| Meilisearch / Typesense | Lighter than Elasticsearch; single-binary deploy; built-in typo tolerance | Still a new service + sync pipeline | Same as above — defer until corpus or quality signals demand it |
| `LIKE '%q%'` only | Trivial | Seq scan on every search; no ranking; case-sensitive default | Fails p95 latency NFR |
| Pre-build search via CDC into a denormalized table | Fast reads | Requires CDC infrastructure not in this codebase | Out of scope for v1 |

## Consequences

### Positive

- One migration, one query — meets the spike time budget
- Typo tolerance out of the box — important UX win for non-native English users
- Language-agnostic — no stemmer config decision to revisit
- Index already enabled in schema — no extension provisioning step
- Single round trip composes cleanly with the access-predicate CTE (per ADR-001)

### Negative

- **No phrase queries.** `"design brief" <-> review` is not expressible. Users searching for an exact phrase will get all items containing the constituent words.
- **No stemming.** `searched`, `searches`, `searching` partially match `search` only by trigram overlap, not by linguistic root. Quality degrades for long-form descriptions.
- **Ranking is shallow.** One similarity score per row — no field weighting (title vs tags vs description), no term frequency, no cover density.
- **Index size is larger.** Trigram GIN indexes are ~2–3× the size of equivalent `tsvector` GIN indexes. On RDS t3.micro this is the metric we monitor.
- **Threshold is a magic number.** `> 0.1` is corpus-tuned; it may need adjustment as content grows.

### Risks

- **Quality complaints at scale.** As corpus grows past ~100k items, "irrelevant results above relevant ones" becomes more likely. **Mitigation:** monitor a sample of search queries with their click-through; if quality degrades, the upgrade trigger is well-defined.
- **Latency degradation.** Trigram GIN index size grows with corpus. **Mitigation:** partial index excludes drafts; if `EXPLAIN ANALYZE` shows planner choosing seq scan, revisit.
- **Lock-in to the threshold.** Code that depends on `score > 0.1` is `pg_trgm`-specific. **Mitigation:** ADR documents this — future contributor reading the threshold knows it doesn't carry over to a different engine.

## Upgrade Triggers (when to revisit)

Concrete signals that justify migrating to `tsvector`, OpenSearch, or Meilisearch:

1. Corpus exceeds ~500k published items and search p95 starts approaching 500ms target
2. > 10% of search requests return zero results despite items existing on terms users would expect to match (signals stemming/synonym gap)
3. Product asks for faceted search (filter counts per `kind` / `tag` / etc.) — Postgres can do this but expensive at scale
4. Product asks for "did you mean" / autocomplete / typeahead suggestions — these are first-class in dedicated engines

## Related

- **Stories**: 002-search-content
- **Standards**: Adds to the "Postgres-native first" pattern alongside ADR-001
- **Previous ADRs**: ADR-001 (single-query access check) — same principle of preferring one round trip over orchestration
- **Future ADRs**: A migration to an external engine, if/when triggered, deserves its own ADR documenting which signals fired and which engine was chosen
