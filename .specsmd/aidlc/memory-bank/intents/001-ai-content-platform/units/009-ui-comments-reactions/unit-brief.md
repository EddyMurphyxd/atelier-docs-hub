---
unit: 009-ui-comments-reactions
intent: 001-ai-content-platform
phase: inception
status: complete
unit_type: frontend
default_bolt_type: simple-construction-bolt
created: 2026-04-23T00:00:00.000Z
updated: 2026-04-23T00:00:00.000Z
---

# Unit Brief: UI Comments & Reactions

## Purpose

Surface the fully-implemented `004-interaction-service` API in the frontend. Adds the reactions bar and threaded comments panel to the Content Detail page. Intentionally deferred from bolt 007 to keep the initial UI bolt focused; the backend API is complete and stable.

## Scope

### In Scope
- Reactions bar on Content Detail page: Love it 😍 / Looks OK 👍 / Got Questions ❓
- One-click reaction toggle (upsert; clicking active reaction removes it)
- Aggregate reaction counts displayed per reaction type
- Threaded comments panel: top-level comments + nested replies
- Markdown rendering for comment body (read mode)
- Markdown input with preview toggle (write mode)
- Post, edit, delete own comment actions
- Optimistic UI updates for reactions (instant feedback, rollback on error)
- Pagination / infinite scroll for comment list (cursor-based)

### Out of Scope
- Notification system (v2)
- Real-time push updates (WebSocket / SSE) — polling on focus is acceptable for v1
- Comment moderation / admin delete — future bolt
- Reaction analytics — future bolt

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-4 | Emoji reactions (😍/👍/❓) + threaded comments with markdown | Must |

---

## Domain Concepts

### Key UI Components
| Component | Description |
|-----------|-------------|
| `ReactionsBar` | Displays three emoji buttons with counts; highlights active user reaction |
| `CommentThread` | Recursive threaded comment list with reply affordance |
| `CommentComposer` | Markdown input with preview toggle; supports reply context |
| `CommentItem` | Single comment: author, timestamp, body (rendered markdown), edit/delete menu |

### Key API Calls
| Action | Endpoint | Method |
|--------|----------|--------|
| Get reactions | `GET /api/v1/content/:id/reactions` | Read |
| Upsert reaction | `POST /api/v1/content/:id/reactions` | Mutate |
| Get comments | `GET /api/v1/content/:id/comments` | Read |
| Add comment | `POST /api/v1/content/:id/comments` | Mutate |
| Edit comment | `PATCH /api/v1/content/:id/comments/:commentId` | Mutate |
| Delete comment | `DELETE /api/v1/content/:id/comments/:commentId` | Mutate |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 5 |
| Must Have | 5 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-reactions-bar | Reactions bar on content detail | Must | Planned |
| 002-reaction-toggle | User toggles own reaction | Must | Planned |
| 003-comment-list | Threaded comment list renders correctly | Must | Planned |
| 004-post-comment | User posts a comment or reply | Must | Planned |
| 005-manage-comment | User edits or deletes own comment | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | JWT for identifying current user |
| 004-interaction-service | All reactions + comments API endpoints |
| 007-ai-content-platform-ui | Content Detail page scaffold to extend |

### Depended By
| Unit | Reason |
|------|--------|
| None | Terminal UI feature |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| `marked` / `remark` | Client-side markdown rendering | Low |
| TanStack Query | Server state + optimistic updates | Low |

---

## Technical Context

### Suggested Technology
- TanStack Query `useMutation` with `optimisticUpdate` for reactions
- `marked` with DOMPurify for safe markdown rendering
- Recursive `CommentThread` component (tree from flat list by `parentId`)
- Tailwind CSS consistent with existing UI unit

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| Backend API (004-interaction-service) | HTTP | REST/JSON |

### Data Storage
| Data | Type | Notes |
|------|------|-------|
| Reactions cache | TanStack Query | Invalidate on mutation |
| Comments cache | TanStack Query | Cursor-based pages |

---

## Constraints

- Only users with content access may react or comment (enforced by API; UI hides controls if 403)
- Markdown must be sanitized client-side (DOMPurify) — server already sanitizes, defence-in-depth
- Edit/delete controls only shown to comment author (use JWT `sub` to compare)
- Must be consistent with existing Tailwind design from bolt 007

---

## Success Criteria

### Functional
- [ ] Reaction bar shows correct counts from API
- [ ] Clicking a reaction updates count optimistically; persists on reload
- [ ] Comments thread renders flat API response as nested tree
- [ ] User can post top-level comment and reply; both appear in thread
- [ ] Author can edit and delete own comment; others cannot see controls

### Non-Functional
- [ ] Reaction optimistic update feels instant (< 50ms visual feedback)
- [ ] Comment list renders up to 100 comments without layout issues

### Quality
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 009-ui-comments-reactions | simple-construction-bolt | 001–005 | Reactions bar + threaded comments on Content Detail page |
