---
id: 002-seed-data
unit: 008-dev-environment
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 008-dev-environment
implemented: true
---

# Story: 002-seed-data

## User Story

**As a** developer or AI E2E agent
**I want** an idempotent seed script that loads representative users, teams, and content
**So that** I can exercise the platform (and write E2E assertions) without hand-crafting fixtures

## Acceptance Criteria

- [ ] **Given** an empty database, **When** I run `pnpm db:seed`, **Then** 1 admin + 1 creator + 1 reviewer + 2 teams + 5 content items are created
- [ ] **Given** seeded data, **When** I re-run `pnpm db:seed`, **Then** the script is idempotent (no duplicate rows, no errors)
- [ ] **Given** seeded content, **When** the AI E2E agent queries the API, **Then** it sees stable IDs / slugs it can reference in assertions
- [ ] **Given** seed runs, **When** content includes BLOBs, **Then** the corresponding objects exist in the local MinIO bucket
- [ ] **Given** a seeded user, **When** the AI agent logs in, **Then** known credentials work (printed at end of `pnpm db:seed`)

## Technical Notes

- Seed script: `scripts/seed.ts` (TypeScript, run via `tsx`)
- Shared Prisma client; uses `upsert` for idempotency
- Sample content covers all supported types: image (PNG), document (PDF), code (TypeScript file), text (.txt), markdown (.md)
- Sample fixtures live in `e2e/fixtures/` and are uploaded to MinIO during seed
- Known credentials documented + printed: `admin@local.test / dev-admin`, `creator@local.test / dev-creator`, `reviewer@local.test / dev-reviewer`
- Teams: `Marketing`, `Engineering` — creator belongs to both
- A few sample reactions and comments seeded so the interaction UI isn't empty

## Dependencies

### Requires
- 001-docker-compose-stack
- 001-auth-service (User model)
- 002-content-service (Content model)
- 003-access-service (Team model)
- 004-interaction-service (Reaction/Comment models — for richer fixtures)

### Enables
- 005-ai-e2e-harness

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Migrations not yet applied | Seed script auto-runs `prisma migrate deploy` first |
| MinIO bucket missing | Seed script creates it before uploading fixtures |
| Partial previous seed (interrupted) | Idempotent upserts converge to the known state |

## Out of Scope

- Realistic load-test data volumes (separate concern; not needed for AI E2E)
- Production seed data
