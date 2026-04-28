---
id: 009-ui-comments-reactions
unit: 009-ui-comments-reactions
intent: 001-ai-content-platform
type: simple-construction-bolt
status: complete
stories:
  - 001-reactions-bar
  - 002-reaction-toggle
  - 003-comment-list
  - 004-post-comment
  - 005-manage-comment
created: 2026-04-23T00:00:00.000Z
started: 2026-04-23T09:00:00.000Z
completed: "2026-04-23T20:47:49Z"
current_stage: null
stages_completed:
  - name: plan
    completed: 2026-04-23T09:10:00.000Z
    artifact: implementation-plan.md
  - name: implement
    completed: 2026-04-23T09:40:00.000Z
    artifact: implementation-walkthrough.md
requires_bolts:
  - 007-ai-content-platform-ui
enables_bolts: []
requires_units:
  - 004-interaction-service
  - 007-ai-content-platform-ui
blocks: false
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 009-ui-comments-reactions

## Overview

Adds the reactions bar and threaded comments panel to the existing Content Detail page. The backend `004-interaction-service` is fully implemented; this bolt is purely frontend work extending the UI scaffold from bolt 007.

## Objective

Implement `ReactionsBar`, `CommentThread`, `CommentComposer`, and `CommentItem` components wired to the live interaction API. Users will be able to react to content, read threaded comments, post replies, and edit or delete their own comments.

## Stories Included

- **001-reactions-bar**: Display reaction counts + highlight active user reaction (Must)
- **002-reaction-toggle**: Optimistic reaction upsert/remove on click (Must)
- **003-comment-list**: Threaded comment list from flat API response, markdown rendered (Must)
- **004-post-comment**: Post top-level comment or reply via composer (Must)
- **005-manage-comment**: Inline edit and delete for comment authors (Must)

## Bolt Type

**Type**: simple-construction-bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Implementation plan → `implementation-plan.md`
- [ ] **2. Implement**: Code → `apps/frontend/src/features/interactions/`
- [ ] **3. Test & Verify**: Test report → `test-walkthrough.md`

## Dependencies

### Requires
- **007-ai-content-platform-ui** (Required): Content Detail page scaffold + Tailwind + TanStack Query already configured

### Enables
- None (terminal UI feature)

### Cross-Unit Dependencies
- **004-interaction-service**: All API endpoints consumed (`/reactions`, `/comments`) — Completed ✅

## Success Criteria

- [ ] All 5 stories implemented and acceptance criteria met
- [ ] Reactions optimistic update works without page reload
- [ ] Comment thread renders nested structure correctly
- [ ] Markdown is sanitized (DOMPurify) before render
- [ ] Edit/delete only visible to comment author
- [ ] Tests passing, coverage > 50%

## Notes

- `marked` + `DOMPurify` must be added to `apps/frontend` package.json if not already present
- Reuse existing toast, modal, and button components from bolt 007 — do not introduce new design primitives
