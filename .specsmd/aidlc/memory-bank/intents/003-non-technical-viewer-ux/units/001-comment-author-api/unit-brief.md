---
unit: 001-comment-author-api
intent: 003-non-technical-viewer-ux
unit_type: backend
default_bolt_type: simple-construction-bolt
phase: inception
status: complete
created: 2026-04-24T12:00:00.000Z
updated: 2026-04-24T12:00:00.000Z
---

# Unit Brief: 001-comment-author-api

## Purpose

Extend the comment list API to include the author's email address in each comment object, so the frontend can display a human-readable name instead of a UUID.

## Scope

- Modify `PrismaCommentRepository.findByContent()` to join the `User` table and include `email`
- Extend `Comment` entity type to include `authorEmail: string`
- Update `ListCommentsUseCase` to pass through the enriched shape
- No changes to POST/PATCH/DELETE comment endpoints
- No changes to domain logic, access control, or auth

## Key Entities

- `Comment` (domain entity) — add `authorEmail: string` field
- `User` (Prisma relation) — source of email via `authorId` foreign key

## Assigned Requirements

- FR-3 (backend half): Comment API returns `authorEmail`

## Dependencies

- None — this unit has no upstream dependencies

## Technical Constraints

- Must not break existing comment API consumers (MCP, frontend)
- `authorEmail` field must always be present (non-nullable) — join is inner join on existing FK
- Use Prisma `include: { author: { select: { email: true } } }` pattern

## Success Criteria

- `GET /content/:id/comments` response includes `authorEmail` on every comment object
- Existing comment tests pass
- TypeScript types updated in domain entity and any shared types package

## Story Summary

- **Total Stories**: 1
- **Must Have**: 1
- **Should Have**: 0
- **Could Have**: 0

### Stories

- [ ] **001-expose-author-email-on-comments** — Backend joins author email onto comment response — Must — Planned
