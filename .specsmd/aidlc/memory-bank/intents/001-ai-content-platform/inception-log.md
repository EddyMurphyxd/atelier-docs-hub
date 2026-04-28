---
intent: 001-ai-content-platform
created: 2026-04-20T00:00:00Z
completed: null
status: in-progress
---

# Inception Log: 001-ai-content-platform

## Overview

**Intent**: Platform for publishing, browsing, reviewing, and sharing AI-generated content (images, text, documents, code) among internal teams, with MCP server for AI client integration and nightly semantic embeddings.
**Type**: green-field
**Created**: 2026-04-20

## Artifacts Created

| Artifact | Status | File |
|----------|--------|------|
| Requirements | ✅ | requirements.md |
| System Context | ✅ | system-context.md |
| Units | ✅ | units.md |
| Unit Briefs (8) | ✅ | units/*/unit-brief.md |
| Stories (38) | ✅ | units/*/stories/*.md |
| Bolt Plan (8 bolts) | ✅ | memory-bank/bolts/001–008/bolt.md |
| Story Index | ✅ | memory-bank/story-index.md |

## Summary

| Metric | Count |
|--------|-------|
| Functional Requirements | 9 |
| Non-Functional Requirements | 5 categories |
| Units | 8 |
| Stories | 38 |
| Bolts Planned | 8 |

## Units Breakdown

| Unit | Stories | Bolts | Priority |
|------|---------|-------|----------|
| 001-auth-service | 4 | 1 | Must |
| 002-content-service | 5 | 1 | Must |
| 003-access-service | 7 | 1 | Must |
| 004-interaction-service | 4 | 1 | Must |
| 005-search-service | 5 | 1 | Must/Should |
| 006-mcp-server | 4 | 1 | Must |
| 007-ai-content-platform-ui | 8 | 1 | Must |
| 008-dev-environment | 6 | 1 | Must |

## Decision Log

| Date | Decision | Rationale | Approved |
|------|----------|-----------|----------|
| 2026-04-20 | Single org, no multi-tenancy for v1 | Internal platform, complexity not justified | Yes |
| 2026-04-20 | No approval workflow for v1 | Creator publishes directly, simpler MVP | Yes |
| 2026-04-20 | Video/audio scoped out for v1 | Scope control; images/docs/code sufficient for MVP | Yes |
| 2026-04-20 | Download scoped out for v1 | Preview sufficient; reduces S3 egress cost | Yes |
| 2026-04-20 | Aurora → RDS t3.micro | $100/month budget + IaC discipline (fully Terraform-managed, in VPC) | Yes |
| 2026-04-20 | MCP: Lambda (dev) / Fargate (prod) | Lambda = zero idle cost in dev; Fargate = no cold starts in prod | Yes |
| 2026-04-20 | Bedrock Titan Embed V2 for semantic embeddings | Cheapest ($0.02/1M tokens), in-VPC (privacy), AWS-native | Yes |
| 2026-04-20 | Permission-based sharing + default team visibility | Google Drive model; creator's teams auto-granted on publish | Yes |
| 2026-04-20 | Reactions: 😍/👍/❓ (go/no-go replaced) | More nuanced than binary; actionable for creators | Yes |
| 2026-04-20 | MCP write operations: publish + search + update metadata | LLM can author content via natural conversation | Yes |
| 2026-04-20 | Nightly embedding (not real-time) | Async, cost-efficient, non-blocking upload | Yes |
| 2026-04-20 | Dedicated dev-environment unit (008) | Local stack + AI E2E harness is foundational; first-class unit gives clear ownership and lets AI test agent rely on a stable interface (`pnpm dev:up`, `pnpm test:e2e:ai`) | Yes |
| 2026-04-20 | Docker Compose (Postgres + MinIO) + mocked Bedrock for local | MinIO is S3-compatible (same SDK); Bedrock mock keeps embeddings deterministic and free locally; preserves prod parity | Yes |

## Scope Changes

| Date | Change | Reason | Impact |
|------|--------|--------|--------|
| 2026-04-20 | Video/audio removed from v1 | Scope control, 2-day timeline | Reduces 002-content-service complexity |
| 2026-04-20 | Download removed from v1 | Scope control | Reduces 002-content-service + UI scope |
| 2026-04-20 | Ratings replaced with emoji reactions | More expressive, clearer semantics | Changes 004-interaction-service domain model |
| 2026-04-20 | Aurora → RDS t3.micro | Budget + IaC discipline | Infrastructure change only, no app code impact |
| 2026-04-20 | Added FR-9 semantic relations | Product decision for AI assistant productivity | +1 unit scope (005-search-service), +2 stories |
| 2026-04-20 | Added unit 008-dev-environment | User requested formal local-dev coverage + AI E2E hand-off | +1 unit, +1 bolt, +6 stories; becomes first bolt in build order |

## Ready for Construction

**Checklist**:
- [x] All requirements documented
- [x] System context defined
- [x] Units decomposed
- [x] Stories created for all units
- [x] Bolts planned
- [ ] Human review complete (Checkpoint 3 pending)

## Next Steps

1. Complete Checkpoint 3 (Artifacts Review) — re-presenting with 8 units
2. If approved → Construction Phase
3. Start with: `008-dev-environment` (foundational; unblocks local execution + AI E2E for all other bolts)
4. Execute: `/specsmd-construction-agent --intent="001-ai-content-platform" --bolt="008-dev-environment"`

## Dependencies

Build order based on unit dependencies:
1. 008-dev-environment (no deps; foundational tooling)
2. 001-auth-service (no app deps)
3. 003-access-service (deps: auth)
4. 002-content-service (deps: auth, access)
5. 004-interaction-service (deps: auth, access)
6. 005-search-service (deps: auth, access, content)
7. 006-mcp-server + 007-ui (deps: all backend units, can run in parallel)
