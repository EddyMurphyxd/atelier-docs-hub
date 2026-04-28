---
stage: implement
bolt: 003-access-service
created: 2026-04-21T16:00:00Z
---

## Implementation Walkthrough: access-service

### Schema Changes

`packages/db/prisma/schema.prisma` — added `GranteeType` enum, `ContentGrant` model, `ShareableLink` model (additive — no existing tables modified).

`packages/db/prisma/migrations/20260421160000_add_access_service/migration.sql` — creates both tables and all indexes.

`packages/db/src/index.ts` — exports `GranteeType`, `ContentGrant`, `ShareableLink` from `@prisma/client`.

### Domain Layer (`apps/backend/src/domain/access/`)

- `errors/index.ts` — `AccessDeniedError`, `ForbiddenError`, `ConflictError`, `LinkExpiredError`, `NotFoundError`, `ValidationError`
- `entities/content-grant.ts`, `entities/shareable-link.ts` — plain interfaces matching Prisma models
- `value-objects/expiry-preset.ts` — `resolveExpiry(preset, customDate, now)` — maps `'1h'|'24h'|'7d'|'custom'` to `Date`, validates custom is in future
- `ports/content-grant.repository.ts`, `ports/shareable-link.repository.ts`, `ports/team.repository.ts`, `ports/user.repository.ts`, `ports/crypto.port.ts` — all repository and service interfaces

### Domain Services

- `services/access-checker.ts` — `canAccess(userId, contentId, role, linkToken?)` — Admin bypass in-memory; single `$queryRaw` UNION ALL for the three DB paths (ADR-001)
- `services/user-admin.service.ts` — `createUser` (email uniqueness + bcrypt hash), `deactivateUser` (self-deactivation guard)
- `services/shareable-link.service.ts` — `generate(contentId, createdBy, preset, customDate?)` — 32-byte `crypto.randomBytes`, base64url-encoded rawToken, SHA-256 tokenHash persisted, raw token returned once

### Application Layer (`apps/backend/src/application/access/`)

8 thin use-case wrappers: `CreateUserUseCase`, `DeactivateUserUseCase`, `CreateTeamUseCase`, `ManageMembersUseCase`, `GrantAccessUseCase` (validates expiry at use-case boundary), `RevokeAccessUseCase`, `GenerateLinkUseCase`, `RevokeLinkUseCase`

### Infrastructure (`apps/backend/src/infrastructure/access/`)

- `crypto/node-crypto.service.ts` — `NodeCryptoService` implementing `CryptoService` via `node:crypto`
- `repositories/prisma-user.repository.ts` — cursor pagination, `setActive`
- `repositories/prisma-team.repository.ts` — `PrismaTeamRepository` + `PrismaTeamMemberRepository` (upsert for idempotent `addMember`)
- `repositories/prisma-grant.repository.ts` — `upsert` on `(contentId, granteeType, granteeId)` unique; `revoke` sets `revokedAt`
- `repositories/prisma-link.repository.ts` — `findForContent` excludes `tokenHash` from response; `create` stores hash only
- `composition-root.ts` — `composeAccess(prisma, baseUrl, frontendBase) → AccessDeps`

### API Layer (`apps/backend/src/api/access/`)

- `access.middleware.ts` — `requireContentAccess(getContentId, checker)` — extracts `?token` query param for shareable link path
- `admin.routes.ts` — 7 routes behind `requireRole('ADMIN')`: user CRUD + team CRUD + member management
- `grant.routes.ts` — 6 routes behind `requireRole('CREATOR', 'ADMIN')`: grant CRUD + link CRUD; raw token returned in URL only
- `link.routes.ts` — `GET /s/:token` — unauthenticated: redirect to login with `next`; authenticated + valid: redirect to content; expired/revoked: `LinkExpiredError` → 403

### Error Handler Extension (`apps/backend/src/api/error.middleware.ts`)

Added handlers for all 6 new access error types: `ValidationError` (400), `ConflictError` (409), `NotFoundError` (404), `ForbiddenError`/`AccessDeniedError` (403 `/errors/forbidden`), `LinkExpiredError` (403 `/errors/link-expired`).

### App Wiring (`apps/backend/src/app.ts`)

- `jwtMiddleware` now covers `/api/v1/*` (wildcard) instead of just `/api/v1/me`
- `buildApp(deps?, access?)` — optional `AccessDeps` parameter mounts admin, grant, and link routes when provided
- Shareable link redirect lives at `/s/:token` (outside `/api/v1`)
