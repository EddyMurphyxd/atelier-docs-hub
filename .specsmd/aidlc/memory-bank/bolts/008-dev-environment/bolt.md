---
id: 008-dev-environment
unit: 008-dev-environment
intent: 001-ai-content-platform
type: simple-construction-bolt
status: complete
stories:
  - 001-docker-compose-stack
  - 002-seed-data
  - 003-bedrock-mock
  - 004-dev-scripts
  - 005-ai-e2e-harness
  - 006-env-bootstrap
created: 2026-04-20T00:00:00.000Z
started: 2026-04-20T10:00:00.000Z
completed: "2026-04-20T22:15:20Z"
current_stage: null
stages_completed:
  - name: plan
    completed: 2026-04-20T10:15:00.000Z
    artifact: implementation-plan.md
  - name: implement
    completed: 2026-04-20T11:00:00.000Z
    artifact: implementation-walkthrough.md
  - name: test
    completed: 2026-04-21T01:10:00.000Z
    artifact: test-walkthrough.md
requires_bolts: []
enables_bolts:
  - 001-auth-service
  - 002-content-service
  - 003-access-service
  - 004-interaction-service
  - 005-search-service
  - 006-mcp-server
  - 007-ai-content-platform-ui
requires_units: []
blocks: true
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 008-dev-environment

## Overview

Foundational tooling bolt: docker-compose stack (Postgres + pgvector + MinIO), idempotent seed data, Bedrock embedding mock, pnpm dev scripts, AI E2E test harness, and env/JWT bootstrap. Enables every other bolt to run and be tested locally.

## Objective

Deliver a one-command local dev stack (`pnpm install && pnpm dev:up`) plus a deterministic, isolated AI E2E harness so the AI test agent can autonomously drive scenarios across the full system.

## Stories Included

- **001-docker-compose-stack**: Postgres + MinIO via docker-compose with health checks (Must)
- **002-seed-data**: Idempotent seed script with users, teams, sample content (Must)
- **003-bedrock-mock**: Local Bedrock embedding mock with deterministic vectors (Must)
- **004-dev-scripts**: pnpm scripts for up/down/reset/seed/migrate (Must)
- **005-ai-e2e-harness**: Test harness with per-run isolation for AI agent (Must)
- **006-env-bootstrap**: `.env.example` + local JWT keypair generation (Should)

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Pending → implementation-plan.md
- [ ] **2. Implement**: Pending → docker-compose.yml, scripts/, e2e/harness.ts, src/packages/ai-clients/
- [ ] **3. Test**: Pending → test-report.md

## Dependencies

### Requires
- None — foundational tooling

### Enables
- All other bolts (001–007) can be developed and tested locally

## Success Criteria

- [ ] `pnpm install && pnpm dev:up` works on macOS + Linux from a fresh clone
- [ ] Seed data is visible via API after `pnpm db:seed`
- [ ] `BEDROCK_MOCK=true` produces deterministic embeddings accepted by search-service
- [ ] AI E2E harness spins up + tears down a scenario in < 10s
- [ ] Tests passing (> 50% coverage on harness utilities)

## Notes

- Treated as the **first bolt to build** — unblocks all application work
- `blocks: true` because other bolts cannot be locally tested without it
- Testing scope 2 (unit + integration) — the harness itself needs tests; the scenarios it enables are counted under the bolts that use it
