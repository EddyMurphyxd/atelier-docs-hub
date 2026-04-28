---
unit: 001-auth-service
bolt: 001-auth-service
stage: model
status: complete
updated: 2026-04-21T01:30:00Z
---

# Static Model - Auth Service

## Bounded Context

**Authentication Context** — owns identity verification and session establishment for the AI Content Platform. Issues and validates RS256 JWTs, enforces credential checks, and exposes a reusable token-validation contract consumed by every other backend bounded context (Content, Access, Interaction, Search, MCP).

The Auth context does **not** own user lifecycle (Admin CRUD, role assignment) — that lives in the Access context. Auth treats `User` and `Role` as a read-only view sufficient to authenticate and stamp a JWT.

**Key boundary**: anything that requires an identity (`userId`, `role`) flows through Auth's middleware; anything that mutates an identity (create/disable user, change role) is out of scope.

## Domain Entities

| Entity | Properties | Business Rules |
|--------|------------|----------------|
| **User** | `id: UserId`, `email: Email`, `passwordHash: PasswordHash`, `role: Role`, `status: UserStatus`, `createdAt: Date` | Email is unique. `passwordHash` is bcrypt cost ≥ 12. `status` ∈ {active, deactivated}; only `active` may log in. Read-only from Auth's perspective (mutations belong to Access). |
| **Session** | `id: SessionId`, `userId: UserId`, `jti: JwtId`, `issuedAt: Date`, `expiresAt: Date`, `revokedAt?: Date` | One row per issued JWT. `expiresAt = issuedAt + 1h`. `revokedAt` is reserved for future logout/revocation; v1 never sets it but the column exists so v2 can blacklist without a migration. |

## Value Objects

| Value Object | Properties | Constraints |
|--------------|------------|-------------|
| **Email** | `value: string` | RFC-5322 syntactic validation; lowercased on construction; equality by normalized value. |
| **PlaintextPassword** | `value: string` | Min 8 chars; never logged; never serialized; exists only inside the login use case, then discarded. |
| **PasswordHash** | `value: string` | bcrypt format; constructed only via `hash(plaintext)` or loaded from DB; never compared with `==`, only via `verify(plaintext, hash)`. |
| **JwtToken** | `value: string` | Compact RS256-serialized string; opaque to callers; only the validator inspects its claims. |
| **JwtClaims** | `sub: UserId`, `role: Role`, `jti: JwtId`, `iat: number`, `exp: number`, `iss: string` | `iss` must equal configured `JWT_ISSUER`. `exp > iat`. `sub` is a UUID. |
| **JwtId** (`jti`) | `value: string` (UUID v4) | Unique per issued token; persisted on `Session` so future revocation can target a single token. |
| **Role** | enum: `Admin \| Editor \| Viewer` | Closed set. Mapped 1:1 to the Prisma `Role` enum. |
| **UserStatus** | enum: `active \| deactivated` | Closed set. |
| **AuthConfig** | `issuer: string`, `publicKeyPem: string`, `privateKeyPem: string`, `accessTokenTtlSeconds: number` | Validated once at startup via zod; `publicKeyPem`/`privateKeyPem` must be parseable PEM RSA keys; missing or malformed → process exits. |
| **RedirectTarget** | `path: string` | Must be a same-origin path starting with `/` and not `//`; rejects external URLs (open-redirect prevention). |
| **Credentials** | `email: Email`, `password: PlaintextPassword` | Composite input to `Login`; validated together; never logged. |

## Aggregates

| Aggregate Root | Members | Invariants |
|----------------|---------|------------|
| **User** | `User` (root), `PasswordHash` (VO), `Role` (VO), `UserStatus` (VO) | Email unique. `status = deactivated` ⇒ login forbidden. Auth never mutates this aggregate; it is rehydrated read-only from the database for credential verification. |
| **Session** | `Session` (root), `JwtId` (VO) | Belongs to exactly one `User`. `expiresAt > issuedAt`. New session created on every successful login (no session reuse in v1). `revokedAt` is monotonic (once set, never cleared). |

`AuthConfig` is **not** an aggregate — it is a singleton value object loaded at process startup.

## Domain Events

| Event | Trigger | Payload |
|-------|---------|---------|
| **UserLoggedIn** | Successful credential verification + JWT issuance | `{ userId, sessionId, jti, role, issuedAt }` |
| **LoginFailed** | Bad credentials, deactivated account, or unknown email | `{ emailHash, reason: 'invalid_credentials' \| 'deactivated' \| 'rate_limited', attemptedAt }` — never includes the actual email or password |
| **TokenValidated** | JWT successfully verified by middleware | `{ userId, jti, route, validatedAt }` (debug-level only; not persisted) |
| **TokenRejected** | JWT verification failed | `{ reason: 'expired' \| 'tampered' \| 'wrong_issuer' \| 'malformed' \| 'missing', route, rejectedAt }` |

Events are emitted via Pino structured logs in v1 (no event bus). The shape above is the contract for the log payload so future migration to EventBridge is mechanical.

## Domain Services

| Service | Operations | Dependencies |
|---------|------------|--------------|
| **PasswordHasher** | `hash(plaintext) → PasswordHash`, `verify(plaintext, hash) → boolean` | bcrypt (cost 12) |
| **TokenIssuer** | `issue(user, sessionId) → JwtToken` | `AuthConfig`, `jose` (RS256 sign) |
| **TokenValidator** | `validate(token) → JwtClaims` (throws `TokenRejectedError` on any failure) | `AuthConfig`, `jose` (RS256 verify) |
| **CredentialAuthenticator** | `authenticate(credentials) → User` (throws `InvalidCredentialsError` on any failure mode) | `UserRepository`, `PasswordHasher` |
| **RedirectGuard** | `sanitize(rawRedirect) → RedirectTarget` (returns home `/` when input is unsafe or absent) | none — pure function |

`CredentialAuthenticator` deliberately collapses "unknown email" and "wrong password" into a single `InvalidCredentialsError` so the API layer cannot accidentally leak user-enumeration signals.

## Repository Interfaces

| Repository | Entity | Methods |
|------------|--------|---------|
| **UserRepository** | `User` | `findActiveByEmail(email: Email): Promise<User \| null>` — only returns users with `status = active`. (No write methods — Auth does not own User mutations.) |
| **SessionRepository** | `Session` | `create(session: Session): Promise<void>`, `findByJti(jti: JwtId): Promise<Session \| null>` (reserved for v2 revocation; not consumed by middleware in v1) |

## Ubiquitous Language

| Term | Definition |
|------|------------|
| **Authentication** | Proving the caller is a known, active platform user. Out: authorization (permission to act on a specific resource — that is the Access context's job). |
| **Login** | The single use case that takes `Credentials`, returns a `JwtToken`, and creates a `Session`. |
| **JWT** | RS256-signed JSON Web Token containing `JwtClaims`. The platform's only first-party bearer-token format. |
| **JTI** (`jti`) | Unique identifier for an individual JWT, persisted on its `Session` to enable targeted revocation in v2. |
| **Session** | Server-side record of an issued JWT. Created on login, never mutated in v1, reserved for revocation in v2. |
| **Bearer Token** | A JWT presented in `Authorization: Bearer <token>` on protected requests. |
| **Protected Route** | A backend HTTP route that requires a valid JWT to execute. Guarded by Auth's middleware. |
| **Shareable Link** | A URL pointing at a content resource that, when accessed unauthenticated, triggers the login-then-redirect-back flow. The link itself is owned by the Content context; Auth only owns the redirect-after-login mechanism. |
| **Redirect Target** | The post-login destination URL. Must be a same-origin path; external URLs are sanitized to `/`. |
| **SSO-Ready** | Auth's configuration surface (issuer, public key) is fully env-driven so swapping to an OIDC IdP is a config change, not a code change. |
| **Auth Boundary** | The logical line at which JWTs are validated. In prod this is AWS API Gateway; in local dev it is the Hono middleware. The middleware contract is identical so code is portable. |
| **Identity Context** | The `{ userId, role }` pair attached to the Hono request after successful JWT validation. The downstream contract every other unit consumes. |
| **User Enumeration** | A vulnerability where the API reveals which emails exist. Auth defends against it by collapsing all login-failure reasons into one error and one HTTP code. |
| **Open Redirect** | A vulnerability where an attacker crafts a redirect to an external domain. Defended against by `RedirectGuard`. |
