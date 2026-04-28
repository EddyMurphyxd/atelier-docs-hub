---
bolt: 003-access-service
created: 2026-04-21T15:50:00Z
status: accepted
superseded_by: null
---

# ADR-001: Single SQL Union Query for Access Check

## Context

The access check (`canAccess`) must determine in a single request whether a user has access to a content item through any of three paths: a direct user grant, a team grant (via team membership), or a valid shareable link. The NFR requires this check to add < 10ms to request latency, and it runs on every protected content endpoint across content-service, interaction-service, and search-service. The standard approach in this codebase uses Prisma ORM methods, which would require three separate async queries and application-level union logic.

## Decision

Implement `AccessChecker.canAccess` using a single `$queryRaw` SQL UNION ALL across all three access paths, returning as soon as any path matches (`LIMIT 1`). Admin bypass and creator ownership are checked in-memory before the DB call.

## Rationale

A single round-trip to Postgres with a `UNION ALL … LIMIT 1` short-circuits at the first matching row — typically one query taking 1–3ms on indexed columns. Three sequential Prisma ORM calls would require 3 round-trips (3–9ms baseline), plus application logic to union the results, with no short-circuit benefit.

The trade-off is raw SQL instead of type-safe ORM. This is contained to one method in `AccessChecker` and is well-covered by integration tests.

### Alternatives Considered

| Alternative | Pros | Cons | Why Rejected |
|---|---|---|---|
| Three separate Prisma queries | Type-safe, idiomatic | 3 round-trips (~3–9ms), no short-circuit | Fails < 10ms NFR under load |
| Prisma `findFirst` with complex `OR` | Still ORM | Prisma generates inefficient cross-join SQL for this shape | ORM can't express `UNION ALL LIMIT 1` correctly |
| DB view / materialized access table | Fast reads | Write complexity, staleness risk, defeats immediate-revocation requirement | Revocation must be instant — no cache |
| Application-level cache (Redis) | Very fast | Cache invalidation on revoke/expire is complex; adds infrastructure dep | Over-engineered for v1 latency target |

## Consequences

### Positive

- Single DB round-trip — meets < 10ms latency target under normal load
- Short-circuits at first matching path — best case is even faster
- Indexed columns (`contentId`, `granteeId`, `tokenHash`) keep query plan efficient
- All three access paths evaluated atomically — no partial-state race conditions

### Negative

- Raw SQL in one domain service method — not type-checked by Prisma
- Requires manual parameter binding care to avoid SQL injection (use `$queryRaw` template literals, not `$queryRawUnsafe`)
- Schema changes to `ContentGrant`, `TeamMembership`, or `ShareableLink` require updating this query manually

### Risks

- **SQL injection**: Mitigated by using Prisma `$queryRaw` with tagged template literals (parameterized), never string concatenation
- **Schema drift**: Mitigated by integration tests that exercise all three paths — a schema change that breaks the query will break tests before reaching production

## Related

- **Stories**: 007-access-check
- **Standards**: Candidate for project tech-stack standards under "Performance-critical DB patterns"
- **Previous ADRs**: None
