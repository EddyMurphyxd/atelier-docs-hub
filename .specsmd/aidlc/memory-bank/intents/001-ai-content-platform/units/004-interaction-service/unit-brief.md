---
unit: 004-interaction-service
intent: 001-ai-content-platform
phase: inception
status: complete
created: 2026-04-20T00:00:00Z
updated: 2026-04-20T00:00:00Z
---

# Unit Brief: Interaction Service

## Purpose

Handles user interactions on content: emoji reactions (😍/👍/❓) and threaded markdown comments. All interactions are scoped to content the user has access to.

## Scope

### In Scope
- Emoji reactions: Love it 😍 / Looks OK 👍 / Got Questions ❓
- One active reaction per user per content item (replaces previous)
- Aggregate reaction counts per content item
- Threaded comments (reply to comment)
- Markdown formatting in comments
- Comment editing and deletion by author

### Out of Scope
- Access control (delegates to 003-access-service for content visibility check)
- Ratings/scores → replaced by emoji reactions per FR-4
- Notifications → out of scope for v1

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-4 | Emoji reactions (😍/👍/❓) + threaded comments with markdown | Must |

---

## Domain Concepts

### Key Entities
| Entity | Description | Attributes |
|--------|-------------|------------|
| Reaction | User's emoji reaction on a content item | id, contentId, userId, type (LOVE/OK/QUESTIONS), createdAt |
| Comment | Text comment on a content item | id, contentId, userId, parentId (nullable), body (markdown), createdAt, updatedAt |

### Key Operations
| Operation | Description | Inputs | Outputs |
|-----------|-------------|--------|---------|
| upsertReaction | Set or replace user's reaction | contentId, userId, reactionType | Reaction |
| getReactionCounts | Aggregate counts per type | contentId | {LOVE: n, OK: n, QUESTIONS: n} |
| addComment | Post a comment or reply | contentId, userId, body, parentId? | Comment |
| getComments | Fetch threaded comments | contentId | Comment[] (threaded) |
| editComment | Update comment body | commentId, userId, body | updated Comment |
| deleteComment | Remove comment | commentId, userId | void |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 4 |
| Must Have | 4 |
| Should Have | 0 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-react-to-content | User reacts to content with an emoji | Must | Planned |
| 002-reaction-counts | Aggregate reaction counts displayed on content | Must | Planned |
| 003-add-comment | User adds a comment or reply to content | Must | Planned |
| 004-manage-comment | User edits or deletes own comment | Must | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 001-auth-service | JWT validation, userId from token |
| 003-access-service | Verify user has access to content before interaction |

### Depended By
| Unit | Reason |
|------|--------|
| 006-mcp-server | get_comments, add_comment tools |
| 007-ai-content-platform-ui | Reactions panel, comments thread |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| AWS RDS | Reactions + comments storage | Low |

---

## Technical Context

### Suggested Technology
- Prisma for reactions and comments
- `marked` or `remark` for markdown rendering (server-side sanitization)
- Upsert pattern for reactions (INSERT ON CONFLICT UPDATE)

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| 003-access-service | Access check | Internal middleware |

### Data Storage
| Data | Type | Volume | Retention |
|------|------|--------|-----------|
| Reactions | PostgreSQL | ~500k rows at scale | Permanent |
| Comments | PostgreSQL | ~100k rows | Permanent (soft delete) |

---

## Constraints

- Users can only interact with content they have access to
- Markdown must be sanitized server-side (no XSS)
- Reaction is per-user per-item (upsert, not append)

---

## Success Criteria

### Functional
- [ ] Reaction replaces previous on re-react
- [ ] Aggregate counts update immediately
- [ ] Comments thread correctly (replies nested under parent)
- [ ] Markdown renders correctly

### Non-Functional
- [ ] Reaction upsert < 100ms

### Quality
- [ ] Code coverage > 50%

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 004-interaction-service | ddd-construction-bolt | 001, 002, 003, 004 | Reactions + comments domain |
