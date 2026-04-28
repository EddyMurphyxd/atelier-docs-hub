---
stage: plan
bolt: 008-dev-environment
created: 2026-04-20T10:05:00Z
---

## Implementation Plan: 008-dev-environment

### Objective

Deliver a one-command local dev stack (`pnpm install && pnpm dev:up`) plus a deterministic, isolated AI E2E harness so the AI test agent can autonomously drive end-to-end scenarios across the full system. This bolt is foundational — it unblocks every other bolt (001–007) by providing local substitutes for AWS RDS, S3, and Bedrock that share the same SDK contracts.

### Deliverables

1. **Monorepo skeleton**: `package.json` (root), `pnpm-workspace.yaml`, `tsconfig.base.json`, `.gitignore`, `.prettierrc`, `.eslintrc.cjs`
2. **Docker Compose stack** (`docker-compose.yml`): Postgres 16 (with `pgvector` + `pg_trgm`) + MinIO + `mc` bucket-init sidecar, with healthchecks and pinned tags
3. **Postgres init script** (`docker/postgres/init.sql`): `CREATE EXTENSION` for `vector` and `pg_trgm`
4. **Shared `ai-clients` package** (`packages/ai-clients/`): factory `createBedrockClient({ mock })` returning either real Bedrock client or deterministic mock
5. **Bedrock mock** (`packages/ai-clients/src/bedrock-mock.ts`): hash-derived PRNG → 1024-dim unit vector, refuses `NODE_ENV=production`
6. **Seed package** (`packages/seed/`): idempotent Prisma `upsert`-based seed (1 admin + 1 creator + 1 reviewer + 2 teams + 5 sample content items)
7. **Prisma schema stub** (`packages/db/prisma/schema.prisma`): minimal models (User, Team, TeamMember, Content) sufficient to seed; full domain models added by units 001–005
8. **E2E harness** (`e2e/harness.ts`): per-scenario Postgres schema + MinIO bucket isolation, deterministic clock, `setupScenario / teardown / setClock / api / db / mcp / ui` surface
9. **Dev scripts** (root `package.json` scripts): `dev:up`, `dev:down`, `dev:reset`, `dev:logs`, `db:migrate`, `db:seed`, `db:reset`, `test:e2e`, `test:e2e:ai`
10. **Bootstrap script** (`scripts/bootstrap.ts`): copy `.env` from `.env.example` if missing; generate RS256 keypair to `.dev/keys/` if absent; idempotent
11. **`.env.example`**: every env var consumed by FE / BE / MCP / search worker, with comments
12. **README**: one-page getting-started covering `pnpm install && pnpm dev:up`

### Dependencies

- `pnpm` (>= 9.0) — workspace package manager
- `docker` + `docker compose` — assumed pre-installed (Docker Desktop or OrbStack)
- `node` (>= 20.10) — engine for tsx + scripts
- `tsx` — TypeScript execution for scripts/seed
- `prisma` + `@prisma/client` — schema + migrations
- `@aws-sdk/client-s3`, `@aws-sdk/s3-request-presigner` — S3 SDK (works against MinIO)
- `@aws-sdk/client-bedrock-runtime` — real Bedrock client
- `playwright` — E2E browser automation (used by harness)
- `node-jose` or built-in `crypto` — RS256 keypair generation (use built-in `crypto.generateKeyPairSync`)
- `pg`, `prisma` — used by harness for per-scenario schema management
- Postgres 16 image with `pgvector` (e.g., `pgvector/pgvector:pg16`)
- MinIO image (`minio/minio:RELEASE.2025-04-08T15-41-24Z`) + `minio/mc` for bucket init

### Technical Approach

#### Repository layout

```text
/
├── package.json                  # root workspace; defines `dev:*` and `test:*` scripts
├── pnpm-workspace.yaml           # workspaces: apps/*, packages/*
├── tsconfig.base.json            # shared strict-mode config
├── .gitignore                    # node_modules, .env, .dev/, e2e/reports/
├── .env.example                  # canonical env var list
├── .prettierrc, .eslintrc.cjs    # shared formatting/linting
├── docker-compose.yml            # postgres + minio + mc-init
├── docker/
│   └── postgres/init.sql         # CREATE EXTENSION vector, pg_trgm
├── scripts/
│   └── bootstrap.ts              # .env + JWT key generation
├── packages/
│   ├── db/                       # Prisma schema + migrations
│   ├── ai-clients/               # Bedrock factory + mock
│   └── seed/                     # idempotent seed script
├── apps/
│   ├── backend/                  # placeholder (built in unit 001)
│   ├── frontend/                 # placeholder (built in unit 007)
│   └── mcp-server/               # placeholder (built in unit 006)
└── e2e/
    ├── harness.ts                # scenario isolation + driver surface
    ├── fixtures/                 # sample BLOBs (PNG, PDF, .ts, .md, .txt)
    └── README.md                 # how AI agent uses the harness
```

#### Bedrock mock — determinism

- Input: `text: string`
- Hash text via SHA-256 → first 16 bytes seed a `xoshiro128**` PRNG
- Generate 1024 floats in `[-1, 1]` → normalize to unit length
- Output matches Titan Embed V2 wire format `{ embedding: number[] }`
- Same input ALWAYS produces same vector (assertion stability)
- Refuses to construct if `process.env.NODE_ENV === 'production'`

#### E2E harness — per-scenario isolation

- `setupScenario({ name })` → creates Postgres schema `scenario_<uuid>`, MinIO bucket `ai-content-dev-<uuid>`, seeds minimal data, returns scenario object
- `teardown(scenario)` → drops schema, removes bucket
- Scenario object exposes:
  - `api`: typed fetch wrapper pointing at backend
  - `ui`: Playwright `Page` (started fresh per scenario)
  - `mcp`: subprocess wrapper that spawns MCP server with `MCP_TRANSPORT=stdio`
  - `db`: Prisma client bound to scenario schema
  - `setClock(date)`: monkey-patches `Date.now` via Vitest `vi.useFakeTimers`
  - `seedContent(...)`: scenario-scoped seed helpers
- `pnpm test:e2e:ai` runs Vitest config that imports harness + iterates scenarios, writing reports to `e2e/reports/<run-id>/`

#### Bootstrap — idempotent

- `scripts/bootstrap.ts` runs as prelude to `dev:up`
- If `.env` missing → copy `.env.example` (warn user to review)
- If `.env` exists → diff against `.env.example`; print warning listing missing keys
- If `.dev/keys/private.pem` + `public.pem` missing → generate RS256 keypair via `crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })`, write PEM-encoded
- If keys exist → reuse
- If `CI=true` and keys missing → fail loudly (CI must inject keys via env)

#### Dev scripts — orchestration

- `dev:up` → `tsx scripts/bootstrap.ts && docker compose up -d --wait && pnpm db:migrate && pnpm db:seed && node scripts/print-credentials.cjs`
- `dev:down` → `docker compose down`
- `dev:reset` → `docker compose down -v && pnpm dev:up`
- `db:migrate` → `pnpm --filter @ai-content/db prisma migrate deploy`
- `db:seed` → `pnpm --filter @ai-content/seed seed`

### Acceptance Criteria

- [ ] `pnpm install && pnpm dev:up` brings up the full local stack from a fresh clone on macOS (verified) and Linux (assumed via container parity)
- [ ] Postgres is reachable on `localhost:5432`, has `vector` and `pg_trgm` extensions enabled
- [ ] MinIO is reachable on `localhost:9000` (S3 API) and `localhost:9001` (console); bucket `ai-content-dev` exists
- [ ] `pnpm db:seed` (and re-runs) produces 1 admin + 1 creator + 1 reviewer + 2 teams + 5 content items without duplicates
- [ ] `BEDROCK_MOCK=true` returns a 1024-dim unit-norm vector deterministically (same input → byte-identical output)
- [ ] Bedrock mock throws if instantiated under `NODE_ENV=production`
- [ ] `e2e/harness.ts` `setupScenario` + `teardown` cycle completes in < 10s (target < 5s after warm cache)
- [ ] Scenarios are isolated — concurrent runs do not see each other's data
- [ ] `.env.example` lists every env var the platform consumes; copying it to `.env` produces a working local config
- [ ] First `dev:up` generates `.dev/keys/{private,public}.pem`; subsequent runs reuse them
- [ ] `.gitignore` excludes `.env`, `.dev/`, `e2e/reports/`, `node_modules`
- [ ] `pnpm dev:up` total wall-clock < 60s after first image pull (warm Docker)

### Risks & Mitigations

| Risk | Mitigation |
|------|-----------|
| Prisma schema must support seed but full domain isn't designed yet | Define minimal schema (User, Team, TeamMember, Content) — units 001–005 will extend via additive migrations |
| MinIO client config differs from S3 (forcePathStyle) | Set `forcePathStyle: true` and `endpoint: process.env.S3_ENDPOINT` so a single `S3_ENDPOINT` env switches local/prod with zero code branching |
| Per-scenario schema requires search_path management | Harness creates Prisma client with `?schema=scenario_<uuid>` connection string; documented in harness README |
| Docker startup race (Postgres ready before extension created) | Use Postgres init script (`/docker-entrypoint-initdb.d/init.sql`) — runs before container reports healthy |
| MCP server subprocess may leak between scenarios | Harness spawns + kills per-scenario; `teardown` waits for exit |

### Out of Scope

- Application logic for any unit (lives in 001–007)
- Real Bedrock / S3 / RDS provisioning (operations phase)
- CI configuration for AWS deployment
- Production secrets management
- Multi-developer cloud-dev environment (e.g., AWS PrivateLink); local Docker only
