---
stage: design
bolt: 004-interaction-service
created: 2026-04-23T10:20:00Z
---

## Technical Design: interaction-service

### Architecture Pattern

Hexagonal (Ports & Adapters) — consistent with all other BCs in this project. Presentation → Application → Domain → Infrastructure. Interaction BC is a leaf node: it reads contentId/userId from upstream BCs but neither exports shared primitives nor emits cross-BC events.

### Layer Structure

```text
apps/backend/src/
├── domain/interaction/
│   ├── entities/
│   │   ├── reaction.ts
│   │   └── comment.ts
│   ├── value-objects/
│   │   ├── reaction-emoji.ts       (enum LOVE | THUMBSUP | QUESTION)
│   │   └── reaction-summary.ts     (computed VO, never persisted)
│   ├── services/
│   │   ├── reaction.service.ts
│   │   └── comment.service.ts
│   ├── ports/
│   │   ├── reaction.repository.ts  (IReactionRepository)
│   │   ├── comment.repository.ts   (ICommentRepository)
│   │   └── markdown-sanitizer.ts   (IMarkdownSanitizer)
│   └── errors/
│       └── index.ts
├── application/interaction/
│   ├── upsert-reaction.use-case.ts
│   ├── remove-reaction.use-case.ts
│   ├── get-reaction-summary.use-case.ts
│   ├── add-comment.use-case.ts
│   ├── edit-comment.use-case.ts
│   ├── delete-comment.use-case.ts
│   └── list-comments.use-case.ts
├── infrastructure/interaction/
│   ├── repositories/
│   │   ├── prisma-reaction.repository.ts
│   │   └── prisma-comment.repository.ts
│   ├── sanitizer/
│   │   └── marked-sanitize-html.sanitizer.ts
│   └── composition-root.ts
└── api/interaction/
    ├── reaction.routes.ts
    ├── comment.routes.ts
    └── index.ts                    (mount point exported to main router)
```

### API Design

All routes require `requireAuth` (JWT). All content-scoped routes require `requireContentAccess` (ADR-001) before proceeding.

**Reactions**

- `POST /api/v1/content/:contentId/reactions`
  - Auth: any authenticated user with content access
  - Body: `{ emoji: "LOVE" | "THUMBSUP" | "QUESTION" }`
  - Response 200: `{ data: ReactionSummary }`
  - Semantics: upsert — replaces previous emoji; idempotent on same emoji
  - Errors: 400 `/errors/validation` (unknown emoji), 403 `/errors/forbidden` (no access), 404 `/errors/not-found` (contentId)

- `DELETE /api/v1/content/:contentId/reactions`
  - Auth: any authenticated user with content access
  - Response 200: `{ data: ReactionSummary }` (updated counts after removal)
  - Semantics: idempotent; no-op if user had no reaction
  - Errors: 403 `/errors/forbidden`, 404 `/errors/not-found`

- `GET /api/v1/content/:contentId/reactions`
  - Auth: any authenticated user with content access
  - Response 200: `{ data: ReactionSummary }`
  - ReactionSummary shape: `{ counts: [{ emoji, count, userReacted }], userReaction: "LOVE"|null }`

**Comments**

- `POST /api/v1/content/:contentId/comments`
  - Auth: any authenticated user with content access
  - Body: `{ body: string, parentId?: string }`
  - Response 201: `{ data: Comment }`
  - Errors: 400 `/errors/validation` (body empty/too long, unknown parentId, depth > 5), 403, 404

- `PATCH /api/v1/content/:contentId/comments/:commentId`
  - Auth: comment author only (role check in use-case)
  - Body: `{ body: string }`
  - Response 200: `{ data: Comment }`
  - Errors: 400 `/errors/validation`, 403 `/errors/forbidden` (not author), 404, 409 `/errors/deleted` (already soft-deleted)

- `DELETE /api/v1/content/:contentId/comments/:commentId`
  - Auth: comment author or Admin
  - Response 204 no content
  - Semantics: soft-delete; `deletedAt` set; body replaced with `[deleted]`
  - Errors: 403 `/errors/forbidden`, 404 `/errors/not-found`

- `GET /api/v1/content/:contentId/comments`
  - Auth: any authenticated user with content access
  - Response 200: `{ data: Comment[] }` — flat list sorted by `createdAt` ASC (client assembles tree via parentId)
  - Includes soft-deleted stubs (body = `[deleted]`) for thread coherence
  - No pagination needed at MVP scale (bounded by content-level engagement)

**Comment response shape**:
```json
{
  "id": "clx...",
  "contentId": "clx...",
  "authorId": "clx...",
  "parentId": null,
  "body": "raw markdown (omitted on soft-delete)",
  "sanitizedBody": "<p>safe html</p>",
  "editedAt": null,
  "deletedAt": null,
  "createdAt": "2026-04-23T10:00:00Z",
  "updatedAt": "2026-04-23T10:00:00Z"
}
```

Note: `body` (raw markdown) is included in API responses for edit-form pre-fill. On soft-delete, both `body` and `sanitizedBody` are `"[deleted]"`.

### Data Model

```prisma
model Reaction {
  id        String        @id @default(cuid())
  contentId String
  userId    String
  emoji     ReactionEmoji
  createdAt DateTime      @default(now())
  updatedAt DateTime      @updatedAt

  @@unique([contentId, userId])
  @@index([contentId])
}

model Comment {
  id            String    @id @default(cuid())
  contentId     String
  authorId      String
  parentId      String?
  body          String    @db.VarChar(2000)
  sanitizedBody String
  editedAt      DateTime?
  deletedAt     DateTime?
  createdAt     DateTime  @default(now())
  updatedAt     DateTime  @updatedAt

  parent  Comment?  @relation("CommentThread", fields: [parentId], references: [id])
  replies Comment[] @relation("CommentThread")

  @@index([contentId])
  @@index([parentId])
}

enum ReactionEmoji {
  LOVE
  THUMBSUP
  QUESTION
}
```

**Migration**: additive — two new tables (`Reaction`, `Comment`) and one new enum (`ReactionEmoji`). No changes to existing tables.

**Reaction upsert SQL** (via `prisma.$executeRaw`):
```sql
INSERT INTO "Reaction" (id, "contentId", "userId", emoji, "createdAt", "updatedAt")
VALUES (gen_random_uuid(), $1, $2, $3::\"ReactionEmoji\", NOW(), NOW())
ON CONFLICT ("contentId", "userId")
DO UPDATE SET emoji = EXCLUDED.emoji, "updatedAt" = NOW()
```

**Reaction aggregate counts query**:
```sql
SELECT emoji, COUNT(*)::int AS count
FROM "Reaction"
WHERE "contentId" = $1
GROUP BY emoji
```

**Comment depth check** (recursive CTE, capped at depth 6 to short-circuit):
```sql
WITH RECURSIVE depth_check AS (
  SELECT id, "parentId", 0 AS depth FROM "Comment" WHERE id = $1
  UNION ALL
  SELECT c.id, c."parentId", dc.depth + 1
  FROM "Comment" c JOIN depth_check dc ON c.id = dc."parentId"
  WHERE dc.depth < 6
)
SELECT MAX(depth) FROM depth_check
```

### Security Design

- **XSS prevention**: `sanitizedBody` computed server-side using `marked` (markdown → HTML) + `sanitize-html` (allowlist strip); client-supplied HTML is never accepted or stored
- **Allowlist**: `p, br, strong, em, code, pre, blockquote, ul, ol, li, a[href], h1-h6` only; all `on*` attributes, `script`, `style`, `iframe` stripped
- **Authorization layers**:
  1. `requireAuth` — JWT validation (from Auth BC)
  2. `requireContentAccess` — access check (ADR-001, from Access BC) applied to all interaction endpoints
  3. Use-case level — authorship check for edit/delete (`requesterId === comment.authorId || role === 'ADMIN'`)
- **No raw body storage without sanitization**: `body` column stores raw markdown for edit-form pre-fill, but this is only served back to the authenticated author; `sanitizedBody` is rendered for all viewers
- **Soft-delete redaction**: on delete, both `body` and `sanitizedBody` replaced with `[deleted]` in the same atomic DB update

### NFR Implementation

- **No pagination for comments at MVP**: content-level engagement is bounded; a single `findByContent` query is acceptable. Add cursor pagination when p95 comment count exceeds 200.
- **Reaction upsert performance**: single `ON CONFLICT DO UPDATE` — O(1), no read-before-write
- **Count query performance**: `@@index([contentId])` on `Reaction` table; GROUP BY on indexed column is fast
- **Depth check**: recursive CTE with depth cap (6 iterations max) — constant-time in practice
- **Sanitizer performance**: `marked` + `sanitize-html` are synchronous and fast (< 5ms for 2000-char input); no async overhead
- **Observability**: Pino structured log on reaction upsert/remove and comment add/edit/delete — `{ action, contentId, userId, commentId? }`

### Integration Points

- **Auth BC**: `requireAuth` middleware imported from `@ai-content/auth-shared` — provides `c.get('user')` with `{ id, role }`
- **Access BC**: `requireContentAccess(contentId, deps)` middleware from `003-access-service` — placed before all interaction handlers
- **No outbound calls**: Interaction BC makes no HTTP calls to other services; all dependencies are in-process via Prisma
- **MCP server** (deferred): `get_comments` and `add_comment` tools in bolt 006 will call the backend interaction endpoints via HTTP — no direct DB access from MCP server
