---
id: 004-dev-scripts
unit: 008-dev-environment
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 008-dev-environment
implemented: true
---

# Story: 004-dev-scripts

## User Story

**As a** developer or AI E2E agent
**I want** a single set of `pnpm` scripts that wrap docker compose, migrations, and seeding
**So that** I never have to remember the underlying commands and the AI agent has a stable interface

## Acceptance Criteria

- [ ] **Given** a fresh clone, **When** I run `pnpm dev:up`, **Then** Docker stack is started, migrations applied, seed loaded, and credentials printed
- [ ] **Given** the stack is running, **When** I run `pnpm dev:down`, **Then** containers stop but volumes persist
- [ ] **Given** the stack is running, **When** I run `pnpm dev:reset`, **Then** containers + volumes are destroyed and a clean stack is brought back up
- [ ] **Given** the stack is up, **When** I run `pnpm db:migrate`, **Then** Prisma migrations are applied
- [ ] **Given** the stack is up, **When** I run `pnpm db:seed`, **Then** seed data is loaded (idempotently)
- [ ] **Given** any script fails, **When** it exits, **Then** exit code is non-zero and the failure message is human-readable

## Technical Notes

- Scripts live in `package.json` at repo root + thin shell wrappers in `scripts/dev-*.sh` for compound commands
- Implemented scripts: `dev:up`, `dev:down`, `dev:reset`, `dev:logs`, `db:migrate`, `db:seed`, `db:reset`
- `dev:up` order: `docker compose up -d --wait` → `pnpm db:migrate` → `pnpm db:seed` → print credentials
- Cross-platform: pure pnpm + node — no bash-only constructs (so works on Windows via WSL too)
- Each script has a `--help` flag (or sane defaults if compound)

## Dependencies

### Requires
- 001-docker-compose-stack
- 002-seed-data

### Enables
- 005-ai-e2e-harness

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Docker daemon not running | Friendly error: "Docker is not running. Start Docker Desktop / OrbStack and retry." |
| Migrations already applied | `db:migrate` is a no-op (no error) |
| `dev:up` after partial previous failure | Cleans up orphan containers and retries cleanly |

## Out of Scope

- Watch mode for migrations (separate `prisma migrate dev` command if needed during schema work)
- CI variants of these scripts (handled in operations phase)
