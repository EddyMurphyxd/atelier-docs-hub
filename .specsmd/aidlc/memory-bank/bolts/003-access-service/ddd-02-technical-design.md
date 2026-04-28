---
stage: design
bolt: 003-access-service
created: 2026-04-21T15:45:00Z
---

## Technical Design: access-service

### Architecture Pattern

Hexagonal (Ports & Adapters) — same pattern as Auth BC. Presentation → Application → Domain → Infrastructure. Access BC exports two shared primitives consumed by downstream BCs: `requireContentAccess` middleware and `createDefaultGrants` trigger.

### Layer Structure

```text
apps/backend/src/
├── domain/access/
│   ├── entities/          user.ts, team.ts, team-membership.ts,
│   │                      content-grant.ts, shareable-link.ts
│   ├── value-objects/     grantee-ref.ts, expiry-preset.ts, access-token.ts
│   ├── services/          access-checker.ts, user-admin.service.ts,
│   │                      shareable-link.service.ts
│   ├── ports/             repositories (5 interfaces), crypto.port.ts
│   └── errors/            index.ts
├── application/access/
│   ├── create-user.use-case.ts
│   ├── deactivate-user.use-case.ts
│   ├── create-team.use-case.ts
│   ├── manage-members.use-case.ts
│   ├── grant-access.use-case.ts
│   ├── revoke-access.use-case.ts
│   ├── generate-link.use-case.ts
│   └── revoke-link.use-case.ts
├── infrastructure/access/
│   ├── repositories/      prisma-user.repository.ts, prisma-team.repository.ts,
│   │                      prisma-membership.repository.ts,
│   │                      prisma-grant.repository.ts, prisma-link.repository.ts
│   ├── crypto/            node-crypto.service.ts
│   └── composition-root.ts
└── api/access/
    ├── admin.routes.ts    (users + teams — Admin only)
    ├── grant.routes.ts    (grants + links — Creator/Admin)
    ├── link.routes.ts     (shareable link redirect)
    └── access.middleware.ts  (requireContentAccess, createDefaultGrants)
```

### API Design

**Admin — Users**

- `POST /api/v1/admin/users` — body: `{ email, role, password }` → 201 `{ data: User }` — requires Admin
- `DELETE /api/v1/admin/users/:userId` — deactivate → 204 — requires Admin; 400 on self-deactivation
- `GET /api/v1/admin/users` — paginated → 200 `{ data: User[], meta: Pagination }` — requires Admin

**Admin — Teams**

- `POST /api/v1/admin/teams` — body: `{ name }` → 201 `{ data: Team }` — requires Admin
- `GET /api/v1/admin/teams` — paginated → 200 — requires Admin
- `POST /api/v1/admin/teams/:teamId/members` — body: `{ userId }` → 204 — requires Admin
- `DELETE /api/v1/admin/teams/:teamId/members/:userId` → 204 — requires Admin

**Creator — Grants**

- `POST /api/v1/content/:contentId/grants` — body: `{ granteeType, granteeId, expiresAt? }` → 201 `{ data: ContentGrant }` — requires Creator|Admin
- `DELETE /api/v1/content/:contentId/grants/:grantId` → 204 — requires Creator|Admin
- `GET /api/v1/content/:contentId/grants` → 200 `{ data: ContentGrant[] }` — requires Creator|Admin

**Creator — Shareable Links**

- `POST /api/v1/content/:contentId/links` — body: `{ preset: '1h'|'24h'|'7d'|'custom', expiresAt? }` → 201 `{ data: { url, expiresAt } }` — requires Creator|Admin; raw token in response URL only, never logged
- `DELETE /api/v1/content/:contentId/links/:linkId` → 204 — requires Creator|Admin
- `GET /api/v1/content/:contentId/links` → 200 `{ data: ShareableLink[] }` (no token field) — requires Creator|Admin

**Shareable Link Redirect**

- `GET /s/:token` — unauthenticated: redirect to `/login?next=/s/:token` (sanitizeRedirect applied); authenticated + valid: redirect to content page; expired/revoked: 403 RFC-7807

**Error types** (`Content-Type: application/problem+json`):

- 400 `/errors/validation` — schema failure, expiry in past, self-deactivation
- 403 `/errors/forbidden` — insufficient role
- 403 `/errors/link-expired` — link past expiry or revoked
- 404 `/errors/not-found` — unknown resource
- 409 `/errors/conflict` — duplicate email

### Data Model

```prisma
model Team {
  id          String           @id @default(cuid())
  name        String           @unique
  createdBy   String
  createdAt   DateTime         @default(now())
  creator     User             @relation("TeamCreator", fields: [createdBy], references: [id])
  memberships TeamMembership[]
}

model TeamMembership {
  id       String   @id @default(cuid())
  teamId   String
  userId   String
  joinedAt DateTime @default(now())
  team     Team     @relation(fields: [teamId], references: [id])
  user     User     @relation(fields: [userId], references: [id])

  @@unique([teamId, userId])
  @@index([userId])
}

model ContentGrant {
  id          String      @id @default(cuid())
  contentId   String
  granteeType GranteeType
  granteeId   String
  grantedBy   String
  expiresAt   DateTime?
  revokedAt   DateTime?
  createdAt   DateTime    @default(now())

  @@unique([contentId, granteeType, granteeId])
  @@index([contentId])
  @@index([granteeId])
}

model ShareableLink {
  id        String    @id @default(cuid())
  contentId String
  tokenHash String    @unique
  createdBy String
  expiresAt DateTime
  revokedAt DateTime?
  createdAt DateTime  @default(now())

  @@index([contentId])
}

enum GranteeType {
  USER
  TEAM
}
```

Migration: additive — new tables only, no changes to existing `User` or `Session` schemas.

### Access Check Query

Single SQL union across all three access paths (Prisma `$queryRaw`):

```sql
SELECT 1 FROM (
  SELECT 1 FROM "ContentGrant"
  WHERE "contentId" = $1 AND "granteeType" = 'USER' AND "granteeId" = $2
    AND "revokedAt" IS NULL AND ("expiresAt" IS NULL OR "expiresAt" > NOW())
  UNION ALL
  SELECT 1 FROM "ContentGrant" cg
  JOIN "TeamMembership" tm ON tm."teamId" = cg."granteeId"
  WHERE cg."contentId" = $1 AND cg."granteeType" = 'TEAM' AND tm."userId" = $2
    AND cg."revokedAt" IS NULL AND (cg."expiresAt" IS NULL OR cg."expiresAt" > NOW())
  UNION ALL
  SELECT 1 FROM "ShareableLink"
  WHERE "contentId" = $1 AND "tokenHash" = $3
    AND "revokedAt" IS NULL AND "expiresAt" > NOW()
) q LIMIT 1
```

Admin bypass and creator check happen before DB call (in-memory role check).

### Security Design

- **Token storage**: raw token never persisted; SHA-256 hash stored; timing-safe via hash comparison
- **Role enforcement**: `requireRole('ADMIN')` / `requireRole('CREATOR', 'ADMIN')` from Auth BC applied at route registration
- **Access check placement**: `requireContentAccess` runs after `jwtMiddleware` — identity always resolved first
- **Self-deactivation guard**: `UserAdminService` throws `ValidationError` when `targetId === requesterId`
- **Expiry validation**: `expiresAt` validated against injected `Clock.now()` at creation time
- **Redirect guard**: `sanitizeRedirect` from `@ai-content/auth-shared` applied to `next` query param on `/s/:token`

### NFR Implementation

- **< 10ms access check**: Single indexed query (`contentId`, `granteeId`, `tokenHash`); no N+1 joins
- **Immediate revocation**: `revokedAt` set synchronously; no cache layer
- **Pagination**: cursor-based on `createdAt` for all list endpoints
- **Observability**: Pino structured log on every access decision — `{ allowed, reason, userId, contentId }`; all grant/revoke mutations logged

### Public Surface (exported for downstream BCs)

```typescript
// Content BC calls on publish to create team grants
export function createDefaultGrants(
  deps: AccessDeps
): (contentId: string, creatorId: string) => Promise<void>

// All content-facing routes use this middleware
export function requireContentAccess(
  contentId: string,
  deps: AccessDeps
): MiddlewareHandler

// MCP server can call directly for tool-level checks
export class AccessChecker {
  canAccess(userId: string, contentId: string, role: Role, linkToken?: string): Promise<boolean>
}
```
