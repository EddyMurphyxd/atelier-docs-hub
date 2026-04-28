---
unit: 001-auth-service
bolt: 001-auth-service
stage: design
status: complete
updated: 2026-04-21T01:45:00Z
---

# Technical Design - Auth Service

## Architecture Pattern

**Hexagonal (Ports & Adapters) on top of layered DDD**, exactly as prescribed by `coding-standards.md`.

Why hexagonal:
- Domain services (`PasswordHasher`, `TokenIssuer`, `TokenValidator`, `CredentialAuthenticator`) depend on **interfaces** (`UserRepository`, `SessionRepository`, `Clock`) — never on Prisma or `jose` directly. This lets the test suite swap in in-memory adapters and lets a future SSO migration replace `TokenValidator` without touching use cases.
- The Hono route handlers and the reusable JWT middleware are both *primary adapters* into the same `Login` and `ValidateToken` use cases. The middleware is therefore not a special case — it is just another caller.

Why not pure Clean Architecture: the concentric "use cases own everything" rigor is overkill for an internal platform with one team and one runtime. The four-layer hexagonal model maps 1:1 onto the file layout standard already in `coding-standards.md`.

## Layer Structure

```text
┌──────────────────────────────────────────────────────────┐
│  Presentation                                             │
│  apps/backend/src/api/auth/                               │
│  - login.route.ts          (POST /api/v1/auth/login)      │
│  - jwt.middleware.ts       (reusable, exported)           │
│  - error.middleware.ts     (RFC-7807 mapper)              │
├──────────────────────────────────────────────────────────┤
│  Application (Use Cases)                                  │
│  apps/backend/src/application/auth/                       │
│  - login.use-case.ts                                      │
│  - validate-token.use-case.ts                             │
│  - sanitize-redirect.use-case.ts                          │
├──────────────────────────────────────────────────────────┤
│  Domain                                                   │
│  apps/backend/src/domain/auth/                            │
│  - entities/    (User, Session)                           │
│  - value-objects/  (Email, PasswordHash, JwtClaims, ...)  │
│  - services/    (PasswordHasher, TokenIssuer,             │
│                  TokenValidator, CredentialAuthenticator, │
│                  RedirectGuard)                           │
│  - errors/      (InvalidCredentialsError,                 │
│                  TokenRejectedError, ConfigError)         │
│  - ports/       (UserRepository, SessionRepository,       │
│                  Clock)                                   │
├──────────────────────────────────────────────────────────┤
│  Infrastructure                                           │
│  apps/backend/src/infrastructure/auth/                    │
│  - prisma-user.repository.ts                              │
│  - prisma-session.repository.ts                           │
│  - bcrypt-password-hasher.ts                              │
│  - jose-token-issuer.ts                                   │
│  - jose-token-validator.ts                                │
│  - system-clock.ts                                        │
│  - auth-config.ts            (zod schema + loader)        │
│  - composition-root.ts       (wires everything)           │
└──────────────────────────────────────────────────────────┘
```

**Reuse boundary**: `jwt.middleware.ts` and `validate-token.use-case.ts` are exported from `apps/backend/src/api/auth/index.ts` so the future MCP server (bolt 006) and other backend units can import them. They have **no Prisma dependency** in v1 — JWT validation is purely cryptographic.

## API Design

| Endpoint | Method | Request | Response |
|----------|--------|---------|----------|
| `/api/v1/auth/login` | POST | `{ "email": string, "password": string }` (zod-validated) | **200**: `{ "data": { "token": string, "expiresAt": ISO8601, "user": { "id": string, "email": string, "role": "ADMIN"\|"CREATOR"\|"REVIEWER" } } }` |
| `/api/v1/auth/login` | POST | invalid credentials / unknown email / deactivated | **401**: RFC-7807 `{ "type": "/errors/invalid-credentials", "title": "Invalid credentials", "status": 401, "detail": "Email or password is incorrect.", "instance": "/api/v1/auth/login" }` |
| `/api/v1/auth/login` | POST | malformed body (missing field, non-email, < 8 char password) | **400**: RFC-7807 `{ "type": "/errors/validation", "title": "Validation Failed", "status": 400, "detail": "...", "instance": "/api/v1/auth/login" }` |
| `/api/v1/auth/login` | POST | rate limited | **429**: RFC-7807 `{ "type": "/errors/rate-limited", "title": "Too Many Requests", "status": 429, "detail": "Try again in <N> seconds.", "instance": "/api/v1/auth/login" }` |
| *(any protected route)* | * | `Authorization: Bearer <jwt>` valid | Pass-through; middleware sets `c.set('identity', { userId, role, jti })` |
| *(any protected route)* | * | missing / expired / tampered JWT | **401**: RFC-7807 `{ "type": "/errors/unauthorized", "title": "Unauthorized", "status": 401, "detail": "<one of: 'Missing token' \| 'Token expired' \| 'Token invalid'>", "instance": "<route>" }` |

**Error-detail policy**: the `detail` string for `/errors/unauthorized` distinguishes *missing* vs *expired* vs *invalid* so clients can decide whether to silently refresh (expired) or hard-redirect to login (missing/invalid). It does **not** distinguish *tampered* from *wrong-issuer* from *malformed* — those collapse to `"Token invalid"` to deny attackers a discrimination oracle.

**No `/auth/logout` in v1**: there is no server-side session tear-down because v1 has no revocation. The frontend simply discards the token. The `Session` row is left to expire naturally and is purged by a future cron.

**Shareable-link redirect (story 003)** is **not** an Auth endpoint — it is implemented entirely on the frontend:
- Unauthenticated visitor lands on `/c/<contentId>` → React route guard reads `JWT` from storage, finds none, calls `RedirectGuard.sanitize(window.location.pathname + window.location.search)`, stores the safe target in `sessionStorage['postLoginRedirect']`, and navigates to `/login`.
- After successful login, the login page reads `sessionStorage['postLoginRedirect']`, deletes it, and navigates there.
- The Auth backend's only contribution is exposing `RedirectGuard` as a shared utility. The use case `sanitize-redirect.use-case.ts` exists so the frontend can import the same logic via the shared `@ai-content/auth-shared` package (created in this bolt) — no duplication, no drift.

## Data Persistence

| Table | Columns | Relationships |
|-------|---------|---------------|
| `User` | (existing — created by bolt 008's seed) `id uuid PK`, `email text UNIQUE NOT NULL`, `passwordHash text NOT NULL`, `displayName text`, `role Role NOT NULL DEFAULT 'REVIEWER'`, `active bool NOT NULL DEFAULT true`, `createdAt timestamptz`, `updatedAt timestamptz` | One-to-many to `Session` (added) |
| `Session` (**new**) | `id uuid PK`, `userId uuid NOT NULL REFERENCES "User"(id) ON DELETE CASCADE`, `jti uuid UNIQUE NOT NULL`, `issuedAt timestamptz NOT NULL DEFAULT now()`, `expiresAt timestamptz NOT NULL`, `revokedAt timestamptz NULL`, `userAgent text NULL`, `ip text NULL` | Belongs to `User`; indexed on `(userId, expiresAt)` for "active sessions per user" queries; indexed on `jti` for revocation lookup. |

**Prisma additions** (drop into `packages/db/prisma/schema.prisma`):

```prisma
model Session {
  id         String    @id @default(uuid())
  userId     String
  user       User      @relation(fields: [userId], references: [id], onDelete: Cascade)
  jti        String    @unique
  issuedAt   DateTime  @default(now())
  expiresAt  DateTime
  revokedAt  DateTime?
  userAgent  String?
  ip         String?

  @@index([userId, expiresAt])
}
```

And add `sessions Session[]` back-relation on `User`.

**Migration strategy**: a single Prisma migration `20260421_add_session_table` — additive only, no rename, no data backfill required.

**Domain ↔ Prisma `Role` mapping**: the existing schema uses `ADMIN | CREATOR | REVIEWER`. The domain model's role names (`Admin/Editor/Viewer`) are **renamed** to match the schema (`ADMIN/CREATOR/REVIEWER`) so the persistence layer stays the source of truth for the closed enum. The `Role` value object simply re-exports the Prisma enum.

**Domain ↔ Prisma `UserStatus`**: the domain model uses `active | deactivated`; the schema uses a `boolean active`. The `User` entity in the domain layer carries `status: UserStatus` derived as `active ? 'active' : 'deactivated'` so business code reads naturally; the Prisma adapter converts back at the boundary.

## Security Design

| Concern | Approach |
|---------|----------|
| **Password storage** | bcrypt cost factor **12** (~250ms on a t3.micro — within the 300ms p95 login budget). Hashes constructed only via `PasswordHasher.hash`; comparison only via `PasswordHasher.verify`. |
| **JWT signing** | RS256 via `jose`. Private key (PEM) loaded once at startup from `JWT_PRIVATE_KEY` env var (which in dev points to `.dev/keys/private.pem` generated by bolt 008's bootstrap; in prod it is hydrated from AWS Secrets Manager and injected into the Fargate task env). |
| **JWT verification** | RS256 verify with `JWT_PUBLIC_KEY`. `iss` claim must equal configured `JWT_ISSUER`. `exp` enforced. `iat` validated to be ≤ now (clock-skew tolerance: 5 seconds, courtesy `jose`). |
| **Token TTL** | 1 hour, configured via `JWT_ACCESS_TTL_SECONDS` (default 3600). No refresh token in v1 — the user re-logs in. The `Session` row's `expiresAt` mirrors the JWT's `exp` so future revocation can sweep expired rows. |
| **Token transport** | `Authorization: Bearer <token>`. Tokens are **never** placed in cookies in v1 (no need; the SPA holds the token in memory + sessionStorage and sends it explicitly). |
| **User enumeration** | All login failures map to **401 + `/errors/invalid-credentials`** with the identical body. Login response time is **constant-time-ish**: when the email is unknown, the use case still runs a dummy bcrypt compare against a precomputed valid hash to avoid a timing oracle. |
| **Open-redirect** | `RedirectGuard.sanitize` accepts only same-origin paths beginning with `/` and not `//` (which would be protocol-relative). Anything else collapses to `/`. Implemented as a pure function — same code on FE and BE via `@ai-content/auth-shared`. |
| **Brute-force / credential stuffing** | In-process token-bucket rate limiter on `POST /auth/login`: **5 failed attempts per IP per 15 minutes** → 429. Implemented via a small in-memory `Map<ip, { count, windowStart }>` — sufficient for an internal platform with one ECS task. A note in the README flags Redis as the upgrade path when we scale beyond one task. |
| **No user enumeration via timing** | See above — dummy bcrypt round on unknown-email path. |
| **Logging** | Pino correlation ID injected by middleware. Log fields whitelist enforces *never* logging `password`, `token`, `Authorization` header, or full email; only `userId` and a `emailHash = sha256(email).slice(0,16)` for failed-login telemetry. |
| **Config validation** | All env vars (`JWT_ISSUER`, `JWT_PRIVATE_KEY`, `JWT_PUBLIC_KEY`, optional `JWT_ACCESS_TTL_SECONDS`, optional `LOGIN_RATE_LIMIT_*`) validated at startup with zod. Any missing/malformed value → `process.exit(1)` with a single-line error pointing at the offending var. |
| **Secrets in dev** | Keys are generated by bolt 008's `pnpm bootstrap` into `.dev/keys/{private,public}.pem` with `0600` permissions. `.dev/` is gitignored. CI never generates keys (refused by bootstrap when `CI=true`). |
| **CORS** | The login endpoint allows `Origin: <frontend-origin from env>` only; credentials disabled (token is bearer, not cookie). |

## NFR Implementation

| Requirement | Design Approach |
|-------------|-----------------|
| **Login p95 < 300ms** | Bcrypt cost 12 ≈ 200–250ms on t3.micro is the dominant cost. Other steps (Prisma user lookup with index on `email`, jose RS256 sign, single Prisma `Session.create`) sum to < 30ms. The dummy bcrypt run on unknown-email keeps the timing budget honest at the cost of doubling worst-case CPU on attacker traffic — acceptable for an internal platform behind API Gateway throttling. |
| **JWT validation must be reusable across all backend units** | Middleware is exported from a thin shared module. It depends only on `AuthConfig` + `jose` + a passed-in `Clock`. No Prisma, no DI container. Other units `import { jwtMiddleware } from '@ai-content/auth-shared'` and pass it to their Hono app. |
| **Zero plaintext passwords in logs or DB** | Single Pino base config with a `redact` paths list: `["req.body.password", "*.password", "*.token", "req.headers.authorization"]`. The `PlaintextPassword` VO has `toJSON() { return '[REDACTED]' }` to defend even when something escapes the redactor. |
| **SSO swap with zero code changes** | The token validator is constructed from `AuthConfig` only. To swap to OIDC, replace `JWT_PUBLIC_KEY` with the IdP's JWKS URI — `jose.createRemoteJWKSet` is wired behind an env flag `JWT_JWKS_URI` so the validator picks JWKS over static key when both are set. The login endpoint becomes a no-op (or 410 Gone) once SSO is enabled — controlled by `JWT_ISSUE_LOCAL=false`. All three switches are env-driven. |
| **Startup fails on bad config** | Zod parse at the top of `composition-root.ts`; on `ZodError`, log a single `error` line listing each violation and `process.exit(1)`. No request can ever be served with a partially-valid config. |
| **Test coverage > 50%** | Unit-test every domain service + use case (target 90%+ on `domain/auth` and `application/auth`). Integration-test the login route + middleware with a real Postgres (provided by bolt 008's harness). |

## Error Handling

| Error Type | Code | Response |
|------------|------|----------|
| `ValidationError` (zod parse fail on body) | 400 | `/errors/validation` with field list in `detail` |
| `InvalidCredentialsError` (any login failure mode) | 401 | `/errors/invalid-credentials` — single message, no discrimination |
| `TokenRejectedError({ reason: 'missing' })` | 401 | `/errors/unauthorized` — `detail: "Missing token"` |
| `TokenRejectedError({ reason: 'expired' })` | 401 | `/errors/unauthorized` — `detail: "Token expired"` |
| `TokenRejectedError({ reason: 'tampered' \| 'wrong_issuer' \| 'malformed' })` | 401 | `/errors/unauthorized` — `detail: "Token invalid"` (collapsed) |
| `RateLimitedError` | 429 | `/errors/rate-limited` — `Retry-After` header set; `detail: "Try again in <N> seconds."` |
| `ConfigError` (startup) | n/a | Process exits with code 1 before any request is served |
| Any uncaught exception | 500 | `/errors/internal` — `detail: "Internal server error"`; full stack logged at `error` level with correlation ID |

All mapping happens in a single `apps/backend/src/api/error.middleware.ts` so use cases throw domain errors and never know about HTTP.

## External Dependencies

| Service | Purpose | Integration |
|---------|---------|-------------|
| **PostgreSQL (RDS / local Docker)** | User + Session storage | Prisma client (already wired by bolt 008's `@ai-content/db` package) |
| **AWS Secrets Manager (prod only)** | Source of `JWT_PRIVATE_KEY` / `JWT_PUBLIC_KEY` | Resolved by Terraform → injected into ECS task env at deploy time. The application code only reads env vars and is identical in dev/prod. |
| **AWS API Gateway (prod only)** | Boundary JWT validation (defense in depth — same `JWT_PUBLIC_KEY` shared via Terraform output) | Out of scope for this bolt's code; configured in IaC. Hono middleware still validates because (a) local dev has no API Gateway and (b) defense in depth survives a misconfigured route. |
| **Pino** | Structured logging | Single `logger` exported from `apps/backend/src/infrastructure/logging/logger.ts` (created in this bolt as the first user — other bolts will reuse) |

## Reusability Contract (consumed by bolts 002–007)

The following symbols are exported from `apps/backend/src/api/auth/index.ts`:

```ts
export { jwtMiddleware }            // Hono middleware factory
export { requireRole }              // Hono middleware factory: requireRole('ADMIN')
export type { Identity }            // { userId: string; role: Role; jti: string }
export { sanitizeRedirect }         // pure function for FE + BE
export type { AuthConfig }          // for downstream config composition
```

Downstream bolts must not reach into `domain/auth` or `application/auth` — only the public surface above.

## Open Questions (resolved here, recorded for the record)

- **Refresh tokens?** Deferred. v1 ships with 1h tokens and re-login. If user feedback demands it, a separate bolt adds `/auth/refresh` and a `RefreshToken` aggregate.
- **Logout?** Deferred. Frontend discards token; server-side revocation is a v2 feature using the already-persisted `Session.jti`.
- **Multi-device session view?** Deferred. The `Session` table records `userAgent` and `ip` so a future "active sessions" UI is a read-only query, no schema change.
- **Password reset?** Out of scope; users are created by Admin in the Access service (bolt 003).
