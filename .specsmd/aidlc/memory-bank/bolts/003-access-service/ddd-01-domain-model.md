---
stage: model
bolt: 003-access-service
created: 2026-04-21T15:30:00Z
---

## Static Model: access-service

### Bounded Context

Access owns **who can see what content and why**. It does not own content itself (Content BC), or identity verification (Auth BC). It answers one question: *does this authenticated user have access to this content item right now?*

Auth BC provides: `userId`, `role`, JWT middleware.
Content BC publishes events that trigger default team visibility grants.
Access BC never mutates content; it only reads `contentId` as a foreign key.

### Entities

- **User** *(read-only projection from Auth BC)*: `id`, `email`, `displayName`, `role (Admin|Creator|Reviewer)`, `active: boolean`, `passwordHash`, `createdAt`, `updatedAt` — Access BC reads but never mutates identity; mutation is owned here only for admin create/deactivate operations (UserAdminService)
- **Team**: `id: string`, `name: string`, `createdBy: string (userId)`, `createdAt: Date` — Business rules: name must be non-empty; team survives all member removals; name unique platform-wide
- **TeamMembership**: `id: string`, `teamId: string`, `userId: string`, `joinedAt: Date` — Business rules: (teamId + userId) unique; removing last member leaves team intact (no auto-deletion)
- **ContentGrant**: `id: string`, `contentId: string`, `granteeType: GranteeType`, `granteeId: string`, `grantedBy: string (userId)`, `expiresAt: Date|null`, `revokedAt: Date|null`, `createdAt: Date` — Business rules: re-granting same grantee is idempotent (upsert updates `expiresAt`); `expiresAt` must be in future at creation; `revokedAt` once set is immutable; access denied if `revokedAt != null` or `expiresAt < now`
- **ShareableLink**: `id: string`, `contentId: string`, `tokenHash: string (SHA-256 hex)`, `createdBy: string (userId)`, `expiresAt: Date`, `revokedAt: Date|null`, `createdAt: Date` — Business rules: token is 32-byte cryptographically random, stored only as SHA-256 hash; raw token returned once at creation, never again; `expiresAt` required and must be future; `revokedAt` immutable once set; one content item may have many active links

### Value Objects

- **AccessToken**: 32-byte cryptographically random value, base64url-encoded — never persisted raw; equality meaningless after creation (one-way hash)
- **TokenHash**: SHA-256 hex string of an AccessToken — persisted in DB; equality by string comparison
- **GranteeRef**: `{ type: GranteeType, id: string }` — immutable; equality by type+id pair
- **GranteeType**: enum `USER | TEAM`
- **ExpiryPreset**: `'1h' | '24h' | '7d' | 'custom'` — maps to `Date` via `toDate(now: Date): Date`; custom requires explicit datetime
- **Role**: `Admin | Creator | Reviewer` — re-exported from `@ai-content/db`

### Aggregates

- **Team** (aggregate root): Members: `TeamMembership[]` — Invariants: membership (teamId+userId) unique; team name non-empty; createdBy must reference valid userId
- **ContentGrant** (aggregate root): Members: none (single entity) — Invariants: granteeRef must reference existing entity at creation; `expiresAt > now` at creation; `revokedAt` write-once
- **ShareableLink** (aggregate root): Members: none — Invariants: `tokenHash` derived from raw token at creation and never changed; `expiresAt` required and future; `revokedAt` write-once

### Domain Events

- **UserCreated**: Trigger: admin creates user — Payload: `{ userId, email, role, createdBy }`
- **UserDeactivated**: Trigger: admin deactivates user — Payload: `{ userId, deactivatedBy }`
- **TeamCreated**: Trigger: admin creates team — Payload: `{ teamId, name, createdBy }`
- **MemberAdded**: Trigger: admin adds user to team — Payload: `{ teamId, userId, addedBy }`
- **MemberRemoved**: Trigger: admin removes user from team — Payload: `{ teamId, userId, removedBy }`
- **GrantCreated**: Trigger: creator/admin grants access — Payload: `{ contentId, granteeType, granteeId, expiresAt, grantedBy }`
- **GrantRevoked**: Trigger: creator/admin revokes grant — Payload: `{ contentId, granteeType, granteeId, revokedBy }`
- **ShareableLinkCreated**: Trigger: creator generates link — Payload: `{ contentId, linkId, expiresAt, createdBy }` — raw token NOT logged
- **ShareableLinkRevoked**: Trigger: creator/admin revokes link — Payload: `{ linkId, contentId, revokedBy }`

### Domain Services

- **UserAdminService**: Operations: `createUser(email, role, initialPasswordHash) → User`, `deactivateUser(targetId, requesterId) → void` — Rules: cannot deactivate own account (400); email uniqueness enforced (409 on conflict); delegates password hashing to BcryptPasswordHasher from Auth BC — Dependencies: `UserRepository`, `PasswordHasher`
- **AccessChecker**: Operations: `canAccess(userId: string, contentId: string, role: Role, linkToken?: string) → Promise<boolean>` — Decision tree: (1) Admin → true; (2) content creator → true; (3) active non-expired non-revoked direct user grant → true; (4) active non-expired non-revoked team grant where user is member → true; (5) valid non-expired non-revoked link matching tokenHash → true; else false — Single SQL query joining all paths — Dependencies: `ContentGrantRepository`, `ShareableLinkRepository`, `TeamMembershipRepository`
- **ShareableLinkService**: Operations: `generate(contentId, createdBy, expiry: ExpiryPreset|Date) → { link: ShareableLink, rawToken: string }` — Generates 32-byte token via `crypto.randomBytes`, SHA-256 hashes it, persists `ShareableLink`, returns raw token once — Dependencies: `ShareableLinkRepository`

### Repository Interfaces

- **UserRepository**: Entity: `User` — Methods: `findById(id) → User|null`, `findByEmail(email) → User|null`, `findAll(opts: PaginationOpts) → Page<User>`, `create(data: CreateUserData) → User`, `setActive(id, active: boolean) → void`
- **TeamRepository**: Entity: `Team` — Methods: `findById(id) → Team|null`, `findAll(opts: PaginationOpts) → Page<Team>`, `create(data: CreateTeamData) → Team`
- **TeamMembershipRepository**: Entity: `TeamMembership` — Methods: `findByTeam(teamId) → TeamMembership[]`, `findByUser(userId) → TeamMembership[]`, `addMember(teamId, userId) → TeamMembership`, `removeMember(teamId, userId) → void`, `getTeamIdsForUser(userId) → string[]`
- **ContentGrantRepository**: Entity: `ContentGrant` — Methods: `findForContent(contentId) → ContentGrant[]`, `upsert(data: UpsertGrantData) → ContentGrant`, `revoke(grantId, revokedBy) → void`
- **ShareableLinkRepository**: Entity: `ShareableLink` — Methods: `findByTokenHash(hash: string) → ShareableLink|null`, `findForContent(contentId) → ShareableLink[]`, `create(data: CreateLinkData) → ShareableLink`, `revoke(linkId, revokedBy) → void`

### Ubiquitous Language

- **Grant**: A permission record allowing a grantee (user or team) to access a content item; may be time-limited via `expiresAt`
- **Grantee**: The recipient of a grant — either a specific user (`USER`) or an entire team (`TEAM`)
- **Default team visibility**: Automatic `TEAM` grants created for all of the creator's teams when content is published; triggered by a domain event from Content BC
- **Explicit grant**: A grant created manually by a Creator or Admin beyond default visibility
- **Shareable link**: A URL carrying a secret one-time-reveal token that grants time-limited access to any *authenticated* user who visits it
- **Access check**: The authoritative decision — given an authenticated identity and a contentId, does the user have access *right now*? Considers role, creator ownership, direct grants, team grants, and shareable links
- **Revocation**: Immediate, permanent withdrawal of a grant or link by setting `revokedAt`; access denied on next check with no delay
- **Token hash**: SHA-256 of the raw access token — only the hash is persisted; raw token revealed once at link creation
- **Team membership**: The association between a user and a team; managed exclusively by Admins
