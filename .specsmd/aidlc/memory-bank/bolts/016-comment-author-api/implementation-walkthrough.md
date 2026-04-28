---
stage: implement
bolt: 016-comment-author-api
created: 2026-04-26T12:05:00Z
---

## Implementation Walkthrough: 001-comment-author-api

### Summary

Extended the comment API to include the author's email address on every comment response. The change touches four files: Prisma schema (relation declaration), domain entity type, Prisma repository (join query), and the test in-memory repository.

### Structure Overview

The change follows the existing DDD layering. The Prisma schema gains a declared `author` relation on `Comment` pointing to `User`, which enables Prisma's `include` API. The domain entity type is widened by one field. The repository maps the joined Prisma result to the domain type. The test in-memory repo is extended to accept an author-email lookup map at construction time.

### Completed Work

- [x] `packages/db/prisma/schema.prisma` — added `author User @relation(fields: [authorId], references: [id])` to `Comment` model; added `comments Comment[]` back-relation to `User` model
- [x] `apps/backend/src/domain/interaction/entities/comment.ts` — added `authorEmail: string` to `Comment` interface
- [x] `apps/backend/src/infrastructure/interaction/repositories/prisma-comment.repository.ts` — updated `create`, `findById`, and `findByContent` to use `include: { author: { select: { email: true } } }` and map `authorEmail: row.author.email`
- [x] `apps/backend/src/api/interaction/interaction.http.test.ts` — updated `InMemoryCommentRepository` to accept `authorEmails` map; wired test users' emails in `buildAll`; added `authorEmail` assertion to POST test and a new `lists comments with authorEmail` test

### Key Decisions

- **No migration required**: The `authorId` FK to `User` already existed in the DB. Adding the `@relation` declaration to the Prisma schema is metadata-only — Prisma needs it to generate the `include` join, but it doesn't change the underlying DB schema.
- **`create` and `findById` also include join**: Kept consistent so any caller receiving a single `Comment` also gets `authorEmail`, not just the list endpoint.
- **In-memory repo accepts email map**: Rather than wiring a full user store into the test repo, a simple `Record<userId, email>` map is passed at construction time. Keeps the test repo lightweight and avoids coupling it to auth infrastructure.

### Deviations from Plan

None — implementation matched the plan exactly.

### Dependencies Added

None.

### Developer Notes

The pre-existing MCP tool surface test (`packages/mcp-server/test/server.test.ts`) was already failing before this bolt — it asserts a stale tool list from a previous iteration. Not related to this change.
