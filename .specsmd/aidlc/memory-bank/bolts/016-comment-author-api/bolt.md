---
id: 016-comment-author-api
unit: 001-comment-author-api
intent: 003-non-technical-viewer-ux
type: simple-construction-bolt
status: complete
stories:
  - 001-expose-author-email-on-comments
created: 2026-04-24T12:00:00.000Z
started: 2026-04-26T12:00:00.000Z
completed: "2026-04-25T23:51:40Z"
current_stage: null
stages_completed:
  - name: plan
    completed: 2026-04-26T12:00:00.000Z
    artifact: implementation-plan.md
  - name: implement
    completed: 2026-04-26T12:05:00.000Z
    artifact: implementation-walkthrough.md
requires_bolts: []
enables_bolts:
  - 017-viewer-ux-ui
requires_units: []
blocks: false
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 016-comment-author-api

## Overview

Small backend surgical change: join the User email onto the Comment list response so the frontend can display human-readable author identities.

## Objective

Extend `PrismaCommentRepository.findByContent()` to include `authorEmail` via a Prisma `include` join, update the `Comment` domain entity type, and verify with existing integration tests.

## Stories Included

- **001-expose-author-email-on-comments**: Backend joins author email onto comment response (Must)

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Review Comment entity, Prisma schema, and existing test coverage
- [ ] **2. Implement**: Add `include: { author: { select: { email: true } } }` to `findByContent`; update `Comment` entity type; update list use-case mapping
- [ ] **3. Test & Verify**: Update integration tests to assert `authorEmail` in response; run full test suite

## Dependencies

### Requires
- None (first bolt for this intent)

### Enables
- 017-viewer-ux-ui (frontend can now display author email)

## Success Criteria

- [ ] `GET /content/:id/comments` includes `authorEmail` on every comment
- [ ] `Comment` TypeScript type includes `authorEmail: string`
- [ ] All existing comment tests pass (updated to include email assertion)
- [ ] No breaking changes to other comment consumers (MCP, other frontend calls)

## Notes

The Prisma `Comment` model has `authorId` as a required foreign key to `User`. The join is always safe — no null handling needed at the DB layer.
