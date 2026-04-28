---
stage: test
bolt: 008-dev-environment
created: 2026-04-21T01:10:00Z
---

## Test Report: 008-dev-environment

### Summary

- **Tests**: 37/37 passed
- **Test files**: 5
- **Duration**: ~430ms
- **Coverage** (v8, instrumented files only): **82.05% stmts / 82.35% branch / 88.88% funcs / 82.05% lines**
- **Coverage target**: 50% — exceeded

### Test Files

- [x] `packages/ai-clients/src/bedrock-mock.test.ts` — deterministic embedding (dim, stability, distinctness, unit-norm, range, empty + unicode inputs); `createBedrockMock` round-trip
- [x] `packages/ai-clients/src/bedrock-factory.test.ts` — mock vs real selection via option + `BEDROCK_MOCK` env; production-mode refusal; real client construction
- [x] `packages/db/src/index.test.ts` — `createPrisma` env/option resolution; schema query-param injection; idempotent overwrite; missing `DATABASE_URL` error
- [x] `scripts/bootstrap.test.ts` — `parseEnvKeys` parsing; `ensureEnv` create/idempotent/missing-keys/no-template; `ensureKeys` generate/idempotent/0600 mode/CI refusal/CI-with-existing-keys
- [x] `scripts/generate-binary-fixtures.test.ts` — `writeIfMissing` create + no-overwrite; `generateBinaryFixtures` create-both + idempotent; PNG magic bytes + IEND chunk; PDF header + EOF marker

### Acceptance Criteria Validation

From `implementation-plan.md`:

- ✅ **Deterministic embedding mock returns 1024-dim, unit-norm, stable, distinct vectors** — verified by `bedrock-mock.test.ts` (6 dedicated tests)
- ✅ **Mock refuses to run under `NODE_ENV=production`** — verified by `bedrock-factory.test.ts`
- ✅ **`BEDROCK_MOCK=true` env switches the factory to mock** — verified by `bedrock-factory.test.ts`
- ✅ **`createPrisma` injects scenario schema into the connection URL** — verified by `db/src/index.test.ts` (overwrites existing `schema=` if present)
- ✅ **Bootstrap is idempotent (env + keys + fixtures)** — verified by `bootstrap.test.ts` and `generate-binary-fixtures.test.ts`
- ✅ **Bootstrap refuses to generate JWT keys under `CI=true`** — verified by `bootstrap.test.ts`
- ✅ **Private key written with 0600 permissions** — verified by `bootstrap.test.ts` (skipped on win32)
- ✅ **Binary fixtures are valid PNG + PDF** — verified by structural assertions (PNG magic + IEND, PDF header + `%%EOF`)
- ⏸ **`pnpm install && pnpm dev:up` works on macOS + Linux** — not exercised by unit tests; requires Docker, deferred to manual verification
- ⏸ **Seed data visible via API after `pnpm db:seed`** — requires running Postgres, deferred to integration of unit 001
- ⏸ **AI E2E harness < 10s spin-up + teardown** — requires Docker stack; deferred to first AI scenario in unit 006/007

### Issues Found

- **Pre-existing pnpm config conflict**: the user's global pnpm config (`~/Library/Preferences/pnpm/rc`) sets `store-dir=/app/.pnpm-store`, which is unwritable on this host. Resolved by adding a project-local `.npmrc` with `store-dir=~/.local/share/pnpm/store` and `manage-package-manager-versions=false`. No code change needed; the override is checked in.
- **Side-effect-on-import in `bootstrap.ts` and `generate-binary-fixtures.ts`** prevented direct unit testing. Refactored both to export pure functions (`ensureEnv`, `ensureKeys`, `parseEnvKeys`, `generateBinaryFixtures`, `writeIfMissing`) with an `isCli()` guard for the script entry point. Behavior unchanged — `pnpm bootstrap` still runs the same operations.

### Notes

- Coverage measured only over the four files exercised by tests (`bedrock-mock.ts`, `bedrock-factory.ts`, `bootstrap.ts`, `generate-binary-fixtures.ts`) plus `packages/db/src/index.ts` (all `createPrisma` lines covered, but excluded by config since `index.ts` is also a barrel export). The harness, seed, and CLI entry blocks are intentionally excluded — they require Docker and will be exercised by the AI E2E harness in downstream bolts.
- `@prisma/client` is mocked in `db/src/index.test.ts` so the test does not require a running Postgres.
- The Bedrock factory's real-client path is constructed but never invoked (would require AWS creds); coverage reflects this.
- E2E harness (`e2e/harness.ts`) has its own vitest config and is invoked via `pnpm test:e2e:ai`. It is not run here because it spawns Docker dependencies and the MCP server (built in unit 006).
