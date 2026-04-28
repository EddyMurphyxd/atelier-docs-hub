---
id: 006-env-bootstrap
unit: 008-dev-environment
intent: 001-ai-content-platform
status: complete
priority: should
created: 2026-04-20T00:00:00.000Z
assigned_bolt: 008-dev-environment
implemented: true
---

# Story: 006-env-bootstrap

## User Story

**As a** developer setting up the project for the first time
**I want** a single `.env.example` and an automatic JWT keypair generator
**So that** I'm not hunting for required env vars or manually crafting RSA keys

## Acceptance Criteria

- [ ] **Given** a fresh clone, **When** I run `pnpm dev:up`, **Then** if `.env` is missing, it is copied from `.env.example` automatically
- [ ] **Given** `.env.example`, **When** I read it, **Then** every env var consumed by any package is listed with a comment describing it
- [ ] **Given** no JWT keys exist, **When** `pnpm dev:up` runs, **Then** an RS256 keypair is generated to `.dev/keys/` (gitignored) and referenced from `.env`
- [ ] **Given** `.dev/keys/` already contains keys, **When** `pnpm dev:up` runs again, **Then** existing keys are reused (not overwritten)
- [ ] **Given** the `.env` file, **When** I inspect it, **Then** it contains zero real-world secrets (only local-safe defaults)

## Technical Notes

- `.env.example` covers: `DATABASE_URL`, `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY`, `JWT_PRIVATE_KEY_PATH`, `JWT_PUBLIC_KEY_PATH`, `BEDROCK_MOCK`, `MCP_TRANSPORT`, `API_BASE_URL`, `VITE_API_BASE_URL`, ...
- Keypair generation via Node's `crypto.generateKeyPairSync('rsa', { modulusLength: 2048 })`
- `.dev/` directory added to `.gitignore`
- Bootstrap is idempotent and runs as part of `pnpm dev:up` prelude

## Dependencies

### Requires
- 004-dev-scripts

### Enables
- 001-auth-service (provides JWT keys it will consume)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| `.env` exists but is missing keys | Print a warning listing missing vars; don't overwrite |
| `.dev/keys/` is corrupted | Clear error with instruction to delete + retry |
| Running on CI without write access | Use env-var-injected keys instead of generating |

## Out of Scope

- Production secret management (operations phase — AWS Secrets Manager / SSM)
- Per-developer overrides via `.env.local` (could add later if needed)
