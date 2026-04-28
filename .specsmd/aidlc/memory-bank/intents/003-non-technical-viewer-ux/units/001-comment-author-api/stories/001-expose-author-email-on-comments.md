---
id: 001-expose-author-email-on-comments
unit: 001-comment-author-api
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 016-comment-author-api
implemented: true
---

# Story: 001-expose-author-email-on-comments

## User Story

**As a** viewer reading comments
**I want** to see who wrote each comment by their name or email
**So that** I know which colleague left the feedback, not a random ID

## Acceptance Criteria

- [ ] **Given** a content item has comments, **When** `GET /content/:id/comments` is called, **Then** each comment object includes `authorEmail: string`
- [ ] **Given** the comment author exists in the User table, **When** the response is serialized, **Then** `authorEmail` matches the user's registered email address
- [ ] **Given** the TypeScript `Comment` domain entity, **When** the type is checked, **Then** `authorEmail: string` is present and non-optional
- [ ] **Given** existing comment API integration tests, **When** run after the change, **Then** all tests pass (tests updated to expect `authorEmail` in response)

## Technical Notes

- In `PrismaCommentRepository.findByContent()`: add `include: { author: { select: { email: true } } }` to the `findMany` query
- Map the Prisma result to the `Comment` entity shape: spread existing fields + `authorEmail: result.author.email`
- Update `Comment` interface in `apps/backend/src/domain/interaction/entities/comment.ts` to add `authorEmail: string`
- The FK `authorId → User.id` is always present (non-nullable on the Prisma schema), so the join is safe — no null handling needed
- No changes to POST/PATCH/DELETE endpoints

## Dependencies

### Requires
- None

### Enables
- 008-comment-author-email-display (frontend shows the email)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| User account soft-deleted but comment exists | Return email anyway (email still in DB row) |
| Very long email address | Returned as-is, no truncation at API layer |

## Out of Scope

- Display name / full name (not in scope; email is sufficient)
- Anonymization of deleted comments (existing soft-delete behavior unchanged)
