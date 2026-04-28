---
id: 001-docker-compose-stack
unit: 008-dev-environment
intent: 001-ai-content-platform
status: complete
priority: must
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 008-dev-environment
implemented: true
---

# Story: 001-docker-compose-stack

## User Story

**As a** developer (or AI E2E agent)
**I want** a single `docker-compose.yml` that boots Postgres + MinIO with the right extensions
**So that** the backend, search worker, and MCP server can run locally against real (not mocked) datastores

## Acceptance Criteria

- [ ] **Given** a fresh clone, **When** I run `docker compose up -d`, **Then** Postgres 16 (with `pgvector` + `pg_trgm`) and MinIO are both healthy within 30s
- [ ] **Given** the stack is up, **When** I connect to Postgres, **Then** the `vector` and `pg_trgm` extensions are already created
- [ ] **Given** the stack is up, **When** the backend opens an S3 client pointing at `http://localhost:9000`, **Then** it can put/get objects from the `ai-content-dev` bucket
- [ ] **Given** I run `docker compose down -v`, **When** I bring the stack back up, **Then** state is fully reset (no leftover data)
- [ ] **Given** the compose file is checked in, **When** I inspect it, **Then** all images are pinned to specific tags (no `:latest`)

## Technical Notes

- `postgres:16` with init script: `CREATE EXTENSION IF NOT EXISTS vector; CREATE EXTENSION IF NOT EXISTS pg_trgm;`
- `minio/minio:RELEASE.2025-XX-XX` exposing `9000` (S3 API) + `9001` (console)
- `mc` init sidecar that creates bucket `ai-content-dev` and applies a permissive dev policy
- Named volumes: `pg-data`, `minio-data`
- Healthchecks on both services; `depends_on: condition: service_healthy` for the init sidecar
- Default credentials in compose file (dev only): postgres/postgres, minio/minioadmin

## Dependencies

### Requires
- None (first story in this unit)

### Enables
- 002-seed-data
- 004-dev-scripts
- 005-ai-e2e-harness

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Port 5432 already in use | Compose fails fast with clear error; document override via `POSTGRES_PORT` env |
| Port 9000 already in use | Compose fails fast; document override via `MINIO_PORT` env |
| Docker not running | Friendly error in `pnpm dev:up`, not raw compose stacktrace |

## Out of Scope

- Production-equivalent volumes / replication
- Containerizing the backend / frontend / MCP (they run via `tsx watch` on the host for fast feedback)
