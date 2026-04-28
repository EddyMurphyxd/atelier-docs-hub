---
stage: implement
bolt: 001-auth-service
created: 2026-04-21T02:30:00Z
---

## Implementation Walkthrough: 001-auth-service

### Summary

Scaffolded `apps/backend` (first backend app in the monorepo), added `Session` to the Prisma schema (one additive migration), and built the auth domain end-to-end across all four hexagonal layers. Created shared `@ai-content/auth-shared` package for code (`Identity`, `sanitizeRedirect`) used by both backend and future frontend.

Backend typecheck: clean. Bolt 008's 37 tests still pass — no regression.

### New / Modified Files

#### Prisma (data model)

- **MOD** `packages/db/prisma/schema.prisma` — added `Session` model + `User.sessions` back-relation; enabled `postgresqlExtensions` preview feature (required for `extensions = [vector, pg_trgm]`)
- **NEW** `packages/db/prisma/migrations/20260421014500_add_session/migration.sql` — additive `Session` table, `jti` UNIQUE index, `(userId, expiresAt)` composite index, `ON DELETE CASCADE` FK
- **MOD** `packages/db/src/index.ts` — re-export `Session` type

#### Shared package — `@ai-content/auth-shared`

Created so the future frontend (bolt 007) and any non-backend consumer can import `Identity` and `sanitizeRedirect` without pulling Hono/Prisma.

- `packages/auth-shared/package.json`, `tsconfig.json`
- `src/index.ts` — barrel
- `src/identity.ts` — `Identity` interface (`{ userId, role, jti }`)
- `src/sanitize-redirect.ts` — pure open-redirect guard

#### Backend app — `apps/backend`

Bootstrap files:
- `package.json` — Hono, jose, bcrypt, pino, zod, workspace deps on `@ai-content/db` and `@ai-content/auth-shared`
- `tsconfig.json` — extends `tsconfig.base.json`
- `src/index.ts` — server entry (`@hono/node-server`)
- `src/app.ts` — Hono app builder (composition + routing + error handler)

**Domain layer** (`src/domain/auth/`):
- `value-objects/email.ts` — `Email.of(raw)`; lowercased; RFC-5322 lite regex
- `value-objects/plaintext-password.ts` — `PlaintextPassword.of(raw)`; min 8 chars; `toJSON()` returns `[REDACTED]`
- `value-objects/jwt-claims.ts` — `JwtClaims` interface
- `entities/user.ts` — `User` (read-only from Auth's view); `status: 'active' | 'deactivated'`
- `entities/session.ts` — `Session`
- `errors/index.ts` — `InvalidCredentialsError`, `TokenRejectedError(reason)`, `RateLimitedError(retryAfterSeconds)`, `ConfigError`
- `ports/clock.ts` — `Clock` interface (testability)
- `ports/user-repository.ts` — `findActiveByEmail` only (no writes)
- `ports/session-repository.ts` — `create`, `findByJti`
- `services/password-hasher.ts` — `PasswordHasher` interface
- `services/token-issuer.ts` — `TokenIssuer` interface (returns `IssuedToken`)
- `services/token-validator.ts` — `TokenValidator` interface
- `services/credential-authenticator.ts` — collapses unknown-email + bad-password into `InvalidCredentialsError`; runs dummy bcrypt verify on unknown-email path (timing-attack defense)
- `services/rate-limiter.ts` — `InMemoryRateLimiter` (token bucket; clock-injected; `hit`/`reset`)

**Application layer** (`src/application/auth/`):
- `login.use-case.ts` — `LoginUseCase`: rate-limit → parse VOs → authenticate → issue JWT → persist Session → reset bucket on success
- `validate-token.use-case.ts` — thin pass-through to `TokenValidator`

**Infrastructure layer** (`src/infrastructure/`):
- `auth/system-clock.ts` — production `Clock`
- `auth/bcrypt-password-hasher.ts` — bcrypt cost 12
- `auth/jose-token-issuer.ts` — RS256 sign via `jose`; lazy key import
- `auth/jose-token-validator.ts` — RS256 verify; supports `publicKeyPem` **or** `jwksUri` (SSO-ready); maps `jose` error codes to `TokenRejectionReason`
- `auth/auth-config.ts` — zod-validated `AuthConfig`; throws `ConfigError` on bad env; supports `JWT_ISSUE_LOCAL=false` for SSO mode
- `auth/composition-root.ts` — wires everything; takes optional overrides for test injection
- `repositories/prisma-user.repository.ts` — `findActiveByEmail` reads `User`, returns null if `!active`
- `repositories/prisma-session.repository.ts` — `create`, `findByJti`
- `logging/logger.ts` — Pino with redact paths (`authorization`, `password`, `token`, `passwordHash`)

**Presentation layer** (`src/api/`):
- `auth/jwt.middleware.ts` — `jwtMiddleware({ validateToken })`, `requireRole(...)`; sets `c.set('identity', { userId, role, jti })`
- `auth/login.route.ts` — `POST /api/v1/auth/login`; zod-validated body; envelope response
- `auth/index.ts` — **public surface** for downstream bolts: `jwtMiddleware`, `requireRole`, `buildLoginRoute`, `sanitizeRedirect`, `Identity`, `AuthConfig`
- `error.middleware.ts` — RFC-7807 mapper: `ZodError → 400 /errors/validation`, `InvalidCredentialsError → 401 /errors/invalid-credentials`, `TokenRejectedError → 401 /errors/unauthorized` with collapsed `detail`, `RateLimitedError → 429 /errors/rate-limited` (sets `Retry-After`), uncaught → `500 /errors/internal`

### Key Implementation Decisions

- **DUMMY_HASH constant** in `credential-authenticator.ts` is a precomputed bcrypt hash. The unknown-email path runs `verify(password, DUMMY_HASH)` to spend roughly the same CPU as the known-email path → no timing oracle. The hash itself is bogus (won't match any real password) so it's safe to commit.
- **`KeyLike` over `CryptoKey`** in `jose-token-issuer.ts` — `CryptoKey` is a DOM type; `jose` exports `KeyLike` for cross-runtime compatibility. (Bug fix during typecheck.)
- **`previewFeatures = ["postgresqlExtensions"]`** added to the Prisma generator — required so the existing `extensions = [vector, pg_trgm]` block parses. Without it Prisma 5.22 errors out. Surprising; not flagged in bolt 008.
- **`hono-zod-validator` not used** — manual `loginBodySchema.parse(raw)` is simpler and lets the global error middleware handle ZodError uniformly. Avoids two error-mapping codepaths.
- **`/me` endpoint** added in `app.ts` as a smoke-test for `jwtMiddleware`. Not part of any auth story per se, but it exercises the protected-route path. Will likely move to a profile/access-service bolt later.
- **No `@hono/node-server` install hook** ran — `--ignore-scripts` is the default for our pnpm setup (set up in bolt 008). This is fine for a Node.js HTTP server.
- **Domain's `UserStatus`** kept as a string literal union rather than re-exporting Prisma's `boolean active` directly — preserves the domain's "ubiquitous language" while the adapter does the mapping.

### Acceptance Criteria Traceability

| Story / AC | Implemented in |
|-----------|----------------|
| 001 — valid credentials → JWT (1h, RS256) | `LoginUseCase` + `JoseTokenIssuer` (TTL = `JWT_ACCESS_TTL_SECONDS`, default 3600) |
| 001 — invalid password → 401 "Invalid credentials" | `CredentialAuthenticator.authenticate` throws `InvalidCredentialsError` → mapped to 401 |
| 001 — non-existent email → 401 (no enumeration) | Same path; dummy bcrypt run; identical error |
| 001 — JWT payload `{sub, role, jti, iat, exp}` | `JoseTokenIssuer.issue` |
| 001 — bcrypt cost 12 | `BcryptPasswordHasher` constructor default |
| 001 — rate limit 5/15min/IP → 429 | `InMemoryRateLimiter` + `LoginUseCase.execute` |
| 001 — never log password/JWT | Pino `redact` config + `PlaintextPassword.toJSON` |
| 001 — deactivated user → 401 | `PrismaUserRepository.findActiveByEmail` returns null when `!active`; collapses to `InvalidCredentialsError` |
| 002 — valid JWT → context set | `jwtMiddleware` → `c.set('identity', ...)` |
| 002 — expired/tampered/missing → 401 | `JoseTokenValidator` + error mapper |
| 002 — middleware reusable | Exported from `apps/backend/src/api/auth/index.ts`; depends only on `ValidateTokenUseCase` |
| 003 — same-origin paths only; external → home | `sanitizeRedirect` (rejects `//`, `/\\`, non-`/` prefix, > 2KB, NUL bytes) |
| 003 — backend-side mechanism | `sanitizeRedirect` exported via `@ai-content/auth-shared` for both FE and BE |
| 004 — env-driven config | `loadAuthConfig` + zod schema |
| 004 — startup fails on bad config | `loadAuthConfig` throws `ConfigError` (caller is expected to log + `process.exit(1)`) |
| 004 — SSO-ready | `JoseTokenValidator` honors `JWT_JWKS_URI` over `JWT_PUBLIC_KEY`; `JWT_ISSUE_LOCAL=false` disables local issuance (login route would 410 — not yet wired; covered by Open Question) |

### Verification

```text
$ pnpm install --ignore-scripts
Done in 2.4s using pnpm v10.33.0

$ pnpm --filter @ai-content/db prisma:generate
✔ Generated Prisma Client (v5.22.0)

$ pnpm --filter @ai-content/backend typecheck
(no output — clean)

$ pnpm --filter @ai-content/auth-shared typecheck
(no output — clean)

$ pnpm test
Test Files  5 passed (5)
     Tests  37 passed (37)        ← bolt 008's tests, no regression
```

### Open Items for Stage 5

- **`JWT_ISSUE_LOCAL=false` does not yet 410 the login route** — config flag is wired but not consumed by `buildLoginRoute`. Add an `if (!config.issueLocal) return 410` branch in Stage 5 or note as a follow-up; story 004 only requires the flag *exists*, not that the SSO path is fully wired this bolt.
- **Integration test against real Postgres** — bolt 008's harness exists but isn't exercised by `pnpm test`. Stage 5 will add at least one integration test for `POST /auth/login` against a scoped schema.
- **`requireRole` is implemented but unused** — keeping it because the design promises it as part of the public surface; downstream bolts (003-access-service) will be the first consumer.
