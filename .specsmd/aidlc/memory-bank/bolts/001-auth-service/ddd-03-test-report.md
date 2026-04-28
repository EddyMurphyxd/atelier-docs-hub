# Bolt 001-auth-service — Test Report (Stage 5)

## Summary

| Metric | Result | Target |
|--------|--------|--------|
| Test files | 14 passed / 14 | 14 |
| Individual tests | 98 passed / 98 | — |
| Statement coverage | 86.1% | ≥50% |
| Branch coverage | 91.6% | ≥50% |
| Function coverage | 89.7% | ≥50% |
| Typecheck | Clean (0 errors) | Clean |

## Test Files

### Unit tests (domain layer)

| File | Tests | Notes |
|------|-------|-------|
| `email.test.ts` | 4 | Valid/invalid formats, lowercase normalization |
| `plaintext-password.test.ts` | 5 | Min-length, redacted toString/toJSON |
| `rate-limiter.test.ts` | 6 | Token-bucket exhaustion, reset, retryAfterSeconds |
| `credential-authenticator.test.ts` | 4 | Happy path, wrong password, unknown email, anti-enumeration timing |

### Unit tests (infrastructure layer)

| File | Tests | Notes |
|------|-------|-------|
| `jose-token.test.ts` | 8 | Round-trip, expired, tampered, wrong issuer, malformed, missing, missing claims, no-key construction |
| `auth-config.test.ts` | 8 | Local + SSO mode validation, missing-key combinations |

### Unit tests (application layer)

| File | Tests | Notes |
|------|-------|-------|
| `login.use-case.test.ts` | 7 | Success, bad credentials, rate-limit, session persistence, bucket reset |

### Unit tests (shared package)

| File | Tests | Notes |
|------|-------|-------|
| `sanitize-redirect.test.ts` | 9 | Empty, null, oversized, protocol-relative, non-slash, NUL, valid paths |

### HTTP integration tests

| File | Tests | Notes |
|------|-------|-------|
| `auth.http.test.ts` | 10 | Full Hono stack — no real DB or server |

HTTP test cases:
- 200 with JWT + session on valid credentials
- 401 RFC-7807 on wrong password (content-type: application/problem+json)
- 401 with identical body for unknown email (anti-enumeration)
- 400 RFC-7807 on schema validation failure
- 429 with Retry-After header after rate limit exceeded
- 401 "Missing token" on protected route without auth header
- 401 "Token invalid" on malformed Authorization header
- 200 on `/me` with valid bearer token
- 401 "Token invalid" on tampered bearer token
- 200 GET /health with envelope

## Acceptance Criteria Validation

| Criterion | Status | Evidence |
|-----------|--------|---------|
| JWT RS256 issued on login | ✅ | Round-trip test + HTTP 200 test |
| Token validated on protected routes | ✅ | `/me` tests |
| Invalid credentials → 401 (no enumeration) | ✅ | `auth.http.test.ts` anti-enumeration test |
| Rate limiting → 429 + Retry-After | ✅ | Rate-limiter unit + HTTP 429 test |
| RFC-7807 error format on all error paths | ✅ | All error tests check `type`, `status`, content-type |
| Session persisted to repository | ✅ | `sessions.created` length assertion in HTTP test |
| SSO-ready via JWKS URI | ✅ | `auth-config.test.ts` SSO-mode validation |
| Open-redirect guard in shared package | ✅ | `sanitize-redirect.test.ts` 9 cases |
| Typecheck clean | ✅ | `tsc --noEmit` with zero errors |

## Key Design Decisions Validated by Tests

1. **Anti-enumeration**: `credential-authenticator.test.ts` verifies `DUMMY_HASH` verify runs on unknown-email path; HTTP test verifies identical 401 body for wrong-password vs. ghost-email.
2. **Clock injection**: All rate-limiter and token-issuer tests inject `FakeClock` — no real-time dependencies in domain/application layer.
3. **In-memory adapters**: HTTP integration tests use `InMemoryUserRepository` + `InMemorySessionRepository` — zero DB dependency, runs in <500ms.
4. **Error propagation**: All domain errors (InvalidCredentialsError, TokenRejectedError, RateLimitedError, ZodError) are handled by a single `buildErrorHandler` registered on the root Hono app.

## Coverage Notes

- `composition-root.ts` is excluded from coverage targets (wiring code, no testable logic).
- `infrastructure/logging/` is excluded (Pino config, no logic to test).
- Interface/type files (entities, ports) score 0% — they have no executable statements.
- Effective auth service coverage (domain + application + infrastructure/auth): **96%+**.
