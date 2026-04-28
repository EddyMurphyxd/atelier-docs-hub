---
stage: plan
bolt: 016-comment-author-api
created: 2026-04-26T12:00:00Z
---

## Implementation Plan: 001-comment-author-api

### Objective

Expose `authorEmail` on every comment returned by `GET /content/:id/comments` by joining the `User` table at the Prisma repository layer. No changes to business logic, access control, or other endpoints.

### Discovery Notes

- **Prisma schema**: `Comment` model has `authorId: String` but **no `@relation` to `User`**. A Prisma relation (`author User @relation(...)`) must be added to the schema before `include` can be used.
- **User model**: has `email: String @unique` — the field we need.
- **Domain entity**: `Comment` interface in `entities/comment.ts` has no `authorEmail` field — must be added.
- **Test pattern**: Tests use an `InMemoryCommentRepository` that constructs `Comment` objects directly. The in-memory repo and test `Comment` factory must also be updated to include `authorEmail`.
- **API route**: `comment.routes.ts` returns `c.json({ data: comments })` — no manual serialization, so once the entity shape includes `authorEmail` it flows through automatically.

### Deliverables

1. `packages/db/prisma/schema.prisma` — add `author User @relation(fields: [authorId], references: [id])` to `Comment`; add back-relation `comments Comment[]` to `User`
2. `apps/backend/src/domain/interaction/entities/comment.ts` — add `authorEmail: string` to `Comment` interface
3. `apps/backend/src/domain/interaction/ports/comment.repository.ts` — verify `findByContent` return type still matches (no change needed if it uses `Comment`)
4. `apps/backend/src/infrastructure/interaction/repositories/prisma-comment.repository.ts` — update `findByContent` to use `include: { author: { select: { email: true } } }` and map result to include `authorEmail`
5. `apps/backend/src/api/interaction/interaction.http.test.ts` — update `InMemoryCommentRepository.create` to accept and store `authorEmail`; update test comment factory to include `authorEmail`; add assertion that `GET /content/:id/comments` response includes `authorEmail`

### Dependencies

- None external — all changes are within the backend package and Prisma schema

### Technical Approach

1. Add Prisma relation (schema change only — no migration needed since `authorId` FK already exists physically; Prisma just needs the relation declared for `include` to work)
2. Run `pnpm --filter @ai-content/db db:generate` to regenerate the Prisma client
3. Update `findByContent` to use `prisma.comment.findMany({ where: { contentId }, orderBy: { createdAt: 'asc' }, include: { author: { select: { email: true } } } })` and map: `{ ...row, authorEmail: row.author.email }`
4. Update domain entity type and in-memory test repo to match

### Acceptance Criteria

- [ ] `GET /content/:id/comments` response includes `authorEmail: string` on every comment object
- [ ] `Comment` TypeScript interface includes `authorEmail: string`
- [ ] Prisma `Comment` model declares `author` relation to `User`
- [ ] `InMemoryCommentRepository` updated so tests compile and pass
- [ ] Existing comment tests pass; at least one test asserts `authorEmail` in response
- [ ] No other endpoints broken (POST/PATCH/DELETE comments unchanged)
