# Auth Service — Backend

JWT-based authentication service for the AI Content Platform. Issues RS256 tokens on login, validates them on protected routes, persists sessions to Postgres, and rate-limits login attempts per IP.

## Prerequisites

- Node.js ≥ 20.10
- pnpm ≥ 9.0
- Docker + Docker Compose (for local Postgres)

---

## Spin up locally

### 1. Install dependencies

From the **monorepo root**:

```sh
pnpm install
```

### 2. Bootstrap the environment

The bootstrap script generates an RS256 keypair, copies `.env.example` → `.env`, and fills in the key paths:

```sh
pnpm bootstrap
```

Keys are written to `.dev/keys/private.pem` and `.dev/keys/public.pem`. These paths are referenced by `JWT_PRIVATE_KEY_PATH` / `JWT_PUBLIC_KEY_PATH` in `.env`.

### 3. Start infrastructure

```sh
pnpm dev:up
```

This runs `docker compose up -d --wait`, applies Prisma migrations, seeds the database, and prints the ready banner with default credentials.

Seeded accounts:

| Email | Password | Role |
|---|---|---|
| `admin@local.test` | `dev-admin` | ADMIN |
| `creator@local.test` | `dev-creator` | CREATOR |
| `reviewer@local.test` | `dev-reviewer` | REVIEWER |

### 4. Start the backend

From the **monorepo root**:

```sh
pnpm dev:backend
```

This loads the root `.env` via `dotenv-cli` before delegating to `tsx watch`. Invoking `pnpm --filter @ai-content/backend dev` directly skips that step and the auth-config validator will reject the empty environment.

The API is available at `http://localhost:3000`.

The auth config accepts the JWT keys in either of two forms:

- `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` — inline PEM strings (production / SSO)
- `JWT_PRIVATE_KEY_PATH` / `JWT_PUBLIC_KEY_PATH` — paths to PEM files (local dev — relative paths resolve against `INIT_CWD`, the directory you ran `pnpm` from)

---

## Environment variables

All auth-related variables are loaded and validated at startup via `src/infrastructure/auth/auth-config.ts`.

| Variable | Required | Default | Description |
|---|---|---|---|
| `JWT_ISSUER` | Yes | — | Issuer claim (`iss`) embedded in every token |
| `JWT_PRIVATE_KEY` | Yes (local mode) | — | PEM-encoded RS256 private key |
| `JWT_PUBLIC_KEY` | Yes (unless JWKS) | — | PEM-encoded RS256 public key |
| `JWT_JWKS_URI` | Alt. to `JWT_PUBLIC_KEY` | — | JWKS endpoint for SSO (Entra, Okta) |
| `JWT_ISSUE_LOCAL` | No | `true` | Set to `false` when tokens come from an external IdP |
| `JWT_ACCESS_TTL_SECONDS` | No | `3600` | Token lifetime in seconds (max 86400) |
| `LOGIN_RATE_LIMIT_MAX` | No | `5` | Max failed attempts before 429 |
| `LOGIN_RATE_LIMIT_WINDOW_SECONDS` | No | `900` | Sliding window for rate-limit bucket |

> `pnpm bootstrap` writes `JWT_PRIVATE_KEY` and `JWT_PUBLIC_KEY` (inline PEM) to `.env` automatically. If you manage keys yourself, paste the PEM string as a single line with `\n` escaped, or use a secrets manager.

---

## API

### `POST /api/v1/auth/login`

**Request**

```json
{
  "email": "reviewer@local.test",
  "password": "dev-reviewer"
}
```

**200 OK**

```json
{
  "data": {
    "token": "<JWT>",
    "expiresAt": "2026-04-21T01:00:00.000Z",
    "user": {
      "id": "...",
      "email": "reviewer@local.test",
      "displayName": "Reviewer",
      "role": "REVIEWER"
    }
  }
}
```

**Error responses** follow [RFC 7807](https://www.rfc-editor.org/rfc/rfc7807) (`Content-Type: application/problem+json`):

| Scenario | Status | `type` |
|---|---|---|
| Wrong email or password | 401 | `/errors/invalid-credentials` |
| Schema validation failure | 400 | `/errors/validation` |
| Rate limit exceeded | 429 | `/errors/rate-limited` |

The 401 body is identical whether the email exists or not (anti-enumeration).

### `GET /api/v1/me` _(protected)_

Requires `Authorization: Bearer <token>`.

**200 OK**

```json
{
  "data": {
    "userId": "...",
    "role": "REVIEWER"
  }
}
```

**Error responses:**

| Scenario | Status | `detail` |
|---|---|---|
| No Authorization header | 401 | `Missing token` |
| Malformed header (not `Bearer …`) | 401 | `Token invalid` |
| Expired / tampered / wrong issuer | 401 | `Token invalid` |

### `GET /health`

```json
{ "data": { "status": "ok" } }
```

---

## Running tests

All tests run from the **monorepo root** (Vitest is configured at root level):

```sh
# Run all tests once
pnpm test

# Run with coverage report
pnpm test --coverage

# Watch mode during development
pnpm exec vitest
```

To run only the auth service tests:

```sh
pnpm exec vitest apps/backend/src
```

### What the tests cover

| Layer | File | Focus |
|---|---|---|
| Domain — value objects | `email.test.ts`, `plaintext-password.test.ts` | Validation, normalization, redaction |
| Domain — services | `rate-limiter.test.ts`, `credential-authenticator.test.ts` | Token-bucket, anti-enumeration |
| Infrastructure | `jose-token.test.ts`, `auth-config.test.ts` | JWT round-trip, 6 rejection reasons, SSO config |
| Application | `login.use-case.test.ts` | Orchestration, session persistence, rate-limit reset |
| HTTP integration | `auth.http.test.ts` | Full Hono stack (no real DB) — 10 scenarios |

Tests use in-memory adapters (`InMemoryUserRepository`, `InMemorySessionRepository`) and a `FakeClock` for deterministic behavior. No running Postgres is needed for the test suite.

**Current coverage: 86% statements / 91% branches.**

---

## SSO / external IdP

To accept tokens issued by Entra ID, Okta, or another RS256-compatible IdP:

```env
JWT_ISSUE_LOCAL=false
JWT_JWKS_URI=https://login.microsoftonline.com/<tenant>/discovery/v2.0/keys
JWT_ISSUER=https://login.microsoftonline.com/<tenant>/v2.0
```

Remove `JWT_PRIVATE_KEY` — the backend will only validate, not issue. The validator fetches and caches the JWKS automatically via `jose`'s `createRemoteJWKSet`.

---

## Teardown

```sh
# Stop containers (keeps data volumes)
pnpm dev:down

# Stop and wipe all data
pnpm dev:reset
```
