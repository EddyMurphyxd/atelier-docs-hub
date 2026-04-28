---
id: 005-search-service
unit: 005-search-service
intent: 001-ai-content-platform
type: ddd-construction-bolt
status: complete
stories:
  - 001-browse-content
  - 002-search-content
  - 003-access-filtered-results
deferred_stories:
  - 004-nightly-embedding   # Bedrock — to revisit
  - 005-related-content     # depends on 004
created: 2026-04-20T00:00:00Z
started: 2026-04-22T11:05:00Z
completed: 2026-04-22T17:50:00Z
current_stage: test
stages_completed:
  - name: model
    completed: 2026-04-22T11:10:00Z
    artifact: ddd-01-domain-model.md
  - name: design
    completed: 2026-04-22T11:45:00Z
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: 2026-04-22T11:55:00Z
    artifacts:
      - adr-002-pgtrgm-over-tsvector.md
      - adr-003-two-endpoints-browse-search.md
  - name: implement
    completed: 2026-04-22T17:30:00Z
    artifact: src/apps/backend/src/domain/search/
  - name: test
    completed: 2026-04-22T17:50:00Z
    artifact: ddd-03-test-report.md

requires_bolts: [001-auth-service, 002-content-service, 003-access-service]
enables_bolts: [006-mcp-server, 007-ai-content-platform-ui]
requires_units: []
blocks: false

complexity:
  avg_complexity: 2
  avg_uncertainty: 2
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 005-search-service

## Overview

Implement browse, full-text search (pg_trgm), access-filtered results, nightly semantic embedding (Bedrock Titan Embed V2 + pgvector), and related content panel.

## Objective

Deliver content discovery — browsing, searching, and semantic relations — all scoped to accessible content with < 500ms p95 search latency.

## Stories Included

- **001-browse-content**: User browses accessible content with pagination (Must)
- **002-search-content**: User searches content by query and filters (Must)
- **003-access-filtered-results**: Search results filtered to user's accessible content (Must)

## Stories Deferred (Bedrock — to revisit)

- **004-nightly-embedding**: Nightly job embeds content via Bedrock Titan Embed V2 (Should)
- **005-related-content**: Related content panel on detail page (Should)

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- [x] **1. Domain Model**: Complete → ddd-01-domain-model.md
- [x] **2. Technical Design**: Complete → ddd-02-technical-design.md
- [x] **3. ADR Analysis**: Complete → adr-002-pgtrgm-over-tsvector.md, adr-003-two-endpoints-browse-search.md
- [x] **4. Implement**: Complete → apps/backend/src/{domain,application,infrastructure,api}/search/, packages/db/prisma/migrations/20260422120000_add_search_indexes/
- [x] **5. Test**: Complete → ddd-03-test-report.md

## Dependencies

### Requires
- 001-auth-service (JWT middleware)
- 002-content-service (published content metadata)
- 003-access-service (access filter logic)

### Enables
- 006-mcp-server (search_content with related suggestions)
- 007-ai-content-platform-ui (browse page, search, related panel)

## Success Criteria

- [x] Browse returns only accessible content (verified by `search.http.test.ts`)
- [ ] Search p95 < 500ms on 100k items (deferred to perf bolt — design covered by ADR-002 + partial GIN index)
- [ ] Nightly embedding runs without user impact (story 004 deferred — Bedrock revisit)
- [ ] Related content panel shows 3–5 items (story 005 deferred — depends on 004)
- [x] Tests passing — 47 new tests across 5 files; 205/205 workspace-wide pass

## Notes

- pgvector extension must be verified available on RDS t3.micro before starting Stage 2
- Uncertainty score 2 due to pgvector + Bedrock VPC endpoint setup
