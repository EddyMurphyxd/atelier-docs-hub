---
stage: model
bolt: 004-interaction-service
created: 2026-04-23T10:00:00Z
---

## Static Model: interaction-service

### Bounded Context

Interaction BC owns **who said what about a piece of content**. It does not own content itself (Content BC), identity (Auth BC), or access rights (Access BC). It answers two questions: *what reactions has this content received?* and *what has been said about this content?*

- Auth BC provides: `userId`, `role`, JWT middleware via `requireAuth`
- Access BC provides: `requireContentAccess` middleware (ADR-001) — must be called before any interaction read or write
- Content BC provides: `contentId` as a foreign key — Interaction BC never mutates content records
- Interaction BC emits no cross-BC events (interactions are terminal — nothing downstream consumes them yet)

---

### Entities

- **Reaction**: `id: string (UUID)`, `contentId: string`, `userId: string`, `emoji: ReactionEmoji`, `createdAt: Date`, `updatedAt: Date`
  - Business rules:
    - One reaction per (userId, contentId) pair — upsert semantics: a second reaction replaces the first (emoji swap allowed)
    - A separate "unreact" action (DELETE) removes the user's reaction entirely
    - Only `ReactionEmoji` values are accepted — open-ended emoji strings are rejected (400)
    - `userId` and `contentId` must exist (FK enforced at DB level; not re-validated in domain)

- **Comment**: `id: string (UUID)`, `contentId: string`, `authorId: string`, `parentId: string|null`, `body: string (markdown)`, `sanitizedBody: string (safe HTML)`, `editedAt: Date|null`, `deletedAt: Date|null`, `createdAt: Date`, `updatedAt: Date`
  - Business rules:
    - `body` must be 1–2 000 characters (raw markdown)
    - `sanitizedBody` is computed server-side via allowlist-based HTML sanitizer — never accepted from client
    - `parentId` references another Comment in the same `contentId` — max nesting depth ≤ 5
    - Only the original `authorId` may edit or soft-delete their comment; Admins may also soft-delete (moderation)
    - Soft-delete: `deletedAt` set; body replaced with `[deleted]` in sanitizedBody; replies remain visible
    - Edits: `body` updated, `sanitizedBody` recomputed, `editedAt` set to now — previous versions not retained
    - A comment thread is the set of all Comments sharing the same root (parentId chain resolves to a Comment with parentId=null)

---

### Value Objects

- **ReactionEmoji**: enum `LOVE | THUMBSUP | QUESTION` — maps to display glyphs `😍 | 👍 | ❓`; no other values accepted
- **ReactionCount**: `{ emoji: ReactionEmoji, count: number, userReacted: boolean }` — computed projection, never persisted; `userReacted` is viewer-relative
- **ReactionSummary**: `{ counts: ReactionCount[], userReaction: ReactionEmoji|null }` — aggregate view for a (contentId, viewerId) pair
- **CommentBody**: raw markdown string validated for length (1–2 000 chars); immutable value until author submits edit
- **SanitizedBody**: server-computed allowlist-filtered HTML from CommentBody — stored column; never accepted from client
- **ThreadDepth**: integer 0–5 (0 = root comment, 5 = max nesting depth) — used only at application layer for invariant enforcement
- **SoftDeletedMarker**: constant string `[deleted]` — replaces `sanitizedBody` on soft-delete

---

### Aggregates

- **Reaction** (aggregate root)
  - Members: single entity (no child entities)
  - Invariants:
    1. (userId + contentId) unique — upsert resolves conflicts
    2. `emoji` must be a valid `ReactionEmoji` member
    3. `contentId` must exist in Content BC (FK)

- **Comment** (aggregate root)
  - Members: single entity (no child entities; thread structure assembled at read time via parentId graph)
  - Invariants:
    1. `body` 1–2 000 chars
    2. `parentId` (when set) must reference a Comment in the same `contentId`
    3. Thread depth from root ≤ 5
    4. `sanitizedBody` always recomputed from `body` server-side
    5. `deletedAt` write-once (soft-delete is permanent)
    6. Only author or Admin may edit/delete

---

### Domain Events

- **ReactionUpserted**: Trigger: user submits reaction (new or changed emoji)
  - Payload: `{ contentId, userId, emoji, previousEmoji: ReactionEmoji|null, upsertedAt }`
  - Consumer: none (terminal); future analytics pipeline hook

- **ReactionRemoved**: Trigger: user removes their reaction (DELETE)
  - Payload: `{ contentId, userId, removedEmoji, removedAt }`
  - Consumer: none

- **CommentAdded**: Trigger: user posts a new comment or reply
  - Payload: `{ commentId, contentId, authorId, parentId: string|null, createdAt }`
  - Consumer: none (future: notification service)

- **CommentEdited**: Trigger: author edits their comment
  - Payload: `{ commentId, contentId, authorId, editedAt }`
  - Consumer: none

- **CommentDeleted**: Trigger: author or Admin soft-deletes comment
  - Payload: `{ commentId, contentId, deletedBy, deletedAt }`
  - Consumer: none

---

### Domain Services

- **ReactionService**
  - Operations:
    - `upsertReaction(contentId: string, userId: string, emoji: ReactionEmoji) → ReactionSummary`
    - `removeReaction(contentId: string, userId: string) → ReactionSummary`
    - `getSummary(contentId: string, viewerId: string) → ReactionSummary`
  - Dependencies: `IReactionRepository`
  - Rules: `requireContentAccess` must be applied upstream (access guard not owned by this service)

- **CommentService**
  - Operations:
    - `addComment(contentId: string, authorId: string, parentId: string|null, body: string) → Comment`
    - `editComment(commentId: string, requesterId: string, newBody: string) → Comment`
    - `deleteComment(commentId: string, requesterId: string, role: Role) → void`
    - `listComments(contentId: string) → Comment[]` — returns all incl. soft-deleted stubs sorted by createdAt
  - Dependencies: `ICommentRepository`, `IMarkdownSanitizer`
  - Rules: access guard applied upstream; soft-deleted stubs (body = `[deleted]`) retained for thread coherence

- **MarkdownSanitizerService** (infrastructure port)
  - Operations: `sanitize(rawMarkdown: string) → string`
  - Allowed tags: `p, br, strong, em, code, pre, blockquote, ul, ol, li, a[href], h1-h6` — no `script`, `style`, `iframe`, `on*` attributes
  - Implementation: `marked` (markdown → HTML) + `sanitize-html` (allowlist filter)

---

### Repository Interfaces

- **IReactionRepository**
  - Entity: `Reaction`
  - Methods:
    - `upsert(data: { contentId, userId, emoji }) → Reaction`
    - `delete(contentId: string, userId: string) → void`
    - `getCounts(contentId: string) → Array<{ emoji: ReactionEmoji, count: number }>`
    - `getUserReaction(contentId: string, userId: string) → ReactionEmoji|null`

- **ICommentRepository**
  - Entity: `Comment`
  - Methods:
    - `create(data: CreateCommentData) → Comment`
    - `findById(id: string) → Comment|null`
    - `findByContent(contentId: string) → Comment[]`
    - `update(id: string, patch: Partial<Pick<Comment, 'body'|'sanitizedBody'|'editedAt'|'deletedAt'>>) → Comment`
    - `getDepth(commentId: string) → number`

---

### Ubiquitous Language

- **Reaction**: A single emoji response (😍/👍/❓) by a user to a content item; one per user per content, upsertable
- **ReactionEmoji**: One of three allowed values: `LOVE (😍)`, `THUMBSUP (👍)`, `QUESTION (❓)`
- **ReactionSummary**: Viewer-relative aggregation — per-emoji counts + whether *this viewer* reacted and with which emoji
- **Upsert reaction**: Replace-or-create semantics — a second reaction always replaces the first rather than adding a second row
- **Unreact**: Explicit removal of the user's current reaction (DELETE), leaving them with no reaction on that content
- **Comment**: A markdown-authored text note by a user on a content item; supports threading via `parentId`
- **Reply**: A comment with a non-null `parentId` referencing another comment on the same content
- **Thread**: The tree of comments rooted at a top-level comment (parentId = null) — includes all replies transitively
- **Thread depth**: Distance from root comment (0 = root, 5 = deepest allowed); enforced at add-time
- **Soft-delete**: Marking a comment deleted by setting `deletedAt`; record retained for thread coherence; body replaced by `[deleted]`
- **Sanitized body**: Server-computed allowlist-filtered HTML from raw markdown; XSS-safe; never accepted from client
