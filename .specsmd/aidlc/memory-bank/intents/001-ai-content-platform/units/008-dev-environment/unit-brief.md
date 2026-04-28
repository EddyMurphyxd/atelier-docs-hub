---
unit: 008-dev-environment
intent: 001-ai-content-platform
phase: inception
status: complete
unit_type: tooling
default_bolt_type: simple-construction-bolt
created: 2026-04-20T00:00:00.000Z
updated: 2026-04-20T00:00:00.000Z
---

# Unit Brief: Local Development Environment

## Purpose

Foundational developer tooling that lets every other unit run, seed, and exercise its functionality on a developer laptop with one command — and gives the AI E2E agent a deterministic, isolated stack to drive end-to-end tests against. Replaces cloud-only dependencies (RDS, S3, Bedrock) with local equivalents that share the same SDK contracts.

## Scope

### In Scope
- `docker-compose.yml` for stateful deps: PostgreSQL (with `pgvector` + `pg_trgm`) + MinIO (S3-compatible)
- Mocked Bedrock embedding client (`BEDROCK_MOCK=true` returns deterministic vectors keyed by content hash)
- Local JWT signing keys (RS256) generated on first `pnpm dev:up`
- Seed data scripts: 1 admin + 1 creator + 1 reviewer + 2 teams + 5 sample content items (image, doc, code, text, markdown) + sample comments/reactions
- Convenience pnpm scripts: `dev:up`, `dev:down`, `dev:reset`, `db:seed`, `db:migrate`, `test:e2e`, `test:e2e:ai`
- AI E2E test harness: per-run database/MinIO bucket isolation, baseline fixture URLs, deterministic clock, reset hook between scenarios
- `.env.example` covering every env var consumed by FE / BE / MCP server / search worker

### Out of Scope
- Application logic (lives in 001–007)
- Cloud infrastructure (Terraform → operations phase)
- CI/CD pipelines (operations phase)
- Production observability stack
- Mocking the MCP host itself (Claude Desktop / CoPilot) — agent tests drive the MCP server directly via stdio

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| — | Foundational tooling — supports all FRs by enabling local execution + AI E2E testing | Must |
| NFR-Testing | Agentic verification (E2E by AI agent) requires deterministic, isolated local stack | Must |

---

## Domain Concepts

### Key Artifacts
| Artifact | Description |
|----------|-------------|
| docker-compose.yml | Postgres (pgvector) + MinIO containers, named volumes, health checks |
| seed/*.ts | Idempotent seed scripts, callable as `pnpm db:seed` |
| mocks/bedrock-client.ts | Drop-in replacement for AWS Bedrock embed client |
| scripts/dev-*.sh | Convenience wrappers (up, down, reset, logs) |
| e2e/fixtures/ | Sample BLOBs (PNG, PDF, .ts file, .md file) used by seed + agent tests |
| e2e/harness.ts | Per-test isolation: unique schema/bucket per run, reset between scenarios |

### Key Operations
| Operation | Trigger | Effect |
|-----------|---------|--------|
| `pnpm dev:up` | Developer | Starts Docker stack, runs migrations, seeds data, prints credentials |
| `pnpm dev:reset` | Developer / AI agent | Tears down + restarts clean stack |
| `pnpm test:e2e:ai` | AI E2E agent | Spins isolated stack, runs scenario, reports outcome |
| `BEDROCK_MOCK=true` | Backend / search worker | Embedding calls return deterministic vectors instead of hitting AWS |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 6 |
| Must Have | 5 |
| Should Have | 1 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-docker-compose-stack | Postgres + MinIO via docker-compose with health checks | Must | Planned |
| 002-seed-data | Idempotent seed script with users, teams, sample content | Must | Planned |
| 003-bedrock-mock | Local Bedrock embedding mock with deterministic vectors | Must | Planned |
| 004-dev-scripts | pnpm scripts for up/down/reset/seed/migrate | Must | Planned |
| 005-ai-e2e-harness | Test harness with per-run isolation for AI agent | Must | Planned |
| 006-env-bootstrap | `.env.example` + local JWT keypair generation | Should | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| None | Foundational — must precede all other units in build order |

### Depended By
| Unit | Reason |
|------|--------|
| 001-auth-service | Local Postgres + JWT keys |
| 002-content-service | Local Postgres + MinIO (S3) |
| 003-access-service | Local Postgres |
| 004-interaction-service | Local Postgres |
| 005-search-service | Local Postgres + pgvector + Bedrock mock |
| 006-mcp-server | Local backend API + seed data |
| 007-ai-content-platform-ui | Local backend API + seed data |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| Docker Desktop / OrbStack | Container runtime | Low — assumed pre-installed |
| MinIO (RELEASE.2025-*) | S3-compatible object storage | Low — stable, AWS SDK compatible |
| postgres:16 + pgvector image | DB with vector extension | Low |

---

## Technical Context

### Suggested Technology
- `docker-compose.yml` v3.8, named volumes, `healthcheck` blocks
- `postgres:16` base image + `CREATE EXTENSION vector, pg_trgm` in init script
- `minio/minio:latest` with default bucket `ai-content-dev` auto-created via `mc` init container
- Seed scripts in TypeScript (`tsx scripts/seed.ts`) sharing the Prisma client
- AI E2E harness: Playwright + a small wrapper exposing `setupScenario()` / `tearDown()` to the agent

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| Backend API (local) | HTTP | tsx watch on `http://localhost:3000` |
| MCP Server (local) | stdio | Spawned as subprocess by AI agent |
| Frontend dev server | HTTP | Vite on `http://localhost:5173` |
| Postgres (local) | TCP | `localhost:5432` |
| MinIO (local) | HTTP | `http://localhost:9000` (S3 API), `http://localhost:9001` (console) |

### Data Storage
| Data | Type | Location | Retention |
|------|------|----------|-----------|
| Local DB | PostgreSQL volume | Docker named volume | Until `dev:reset` |
| Local BLOBs | MinIO volume | Docker named volume | Until `dev:reset` |
| Local JWT keys | Filesystem | `.dev/keys/` (gitignored) | Generated once per machine |

---

## Constraints

- Same AWS SDK code paths must work against MinIO (no branching on environment)
- Bedrock mock must be deterministic — same input → same vector — so AI agent assertions are stable
- One-command bring-up: `pnpm install && pnpm dev:up` from a fresh clone
- AI E2E harness must guarantee test isolation; flaky shared state is unacceptable for autonomous agent runs
- No production credentials or real AWS calls from local stack (cost + safety)
- All container images pinned to tags (no `latest` for reproducibility, except MinIO console image)

---

## Success Criteria

### Functional
- [ ] `pnpm install && pnpm dev:up` brings up a fully working stack on macOS + Linux
- [ ] Seed data is visible in UI and via API after `pnpm db:seed`
- [ ] BLOB upload/download against MinIO succeeds via the same code that talks to S3 in prod
- [ ] `BEDROCK_MOCK=true` returns vectors that pass schema validation in search-service
- [ ] AI E2E agent can run a scenario, assert outcome, and reset state without human intervention

### Non-Functional
- [ ] `pnpm dev:up` completes in < 60s on a developer laptop (after first image pull)
- [ ] Per-scenario reset (`harness.reset()`) completes in < 5s

### Quality
- [ ] All scripts documented in repo `README.md`
- [ ] `.env.example` lists every env var consumed by any unit
- [ ] No checked-in secrets

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 008-dev-environment | simple-construction-bolt | 001, 002, 003, 004, 005, 006 | Full local dev stack + AI E2E harness |
