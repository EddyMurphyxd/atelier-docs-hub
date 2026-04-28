---
stage: plan
bolt: 009-ui-comments-reactions
created: 2026-04-23T09:00:00Z
---

## Implementation Plan: UI Comments & Reactions

### Objective

Extend the Content Detail page (from bolt 007) with a reactions bar and threaded comments panel, wired to the live `004-interaction-service` API. All backend endpoints are complete — this is purely frontend work.

### Deliverables

- `ReactionsBar` component — emoji buttons (😍 👍 ❓) with counts, highlights active user reaction
- `useReactions` hook — TanStack Query `useQuery` + `useMutation` with optimistic update + rollback
- `CommentThread` component — recursive tree renderer from flat `parentId`-keyed API response
- `CommentItem` component — author, timestamp, rendered markdown body, edit/delete menu (author only)
- `CommentComposer` component — markdown textarea with preview toggle, handles top-level + reply context
- `useComments` hook — TanStack Query `useInfiniteQuery` (cursor-based) + mutation hooks (post/edit/delete)
- Feature API layer — typed fetch wrappers for all 6 interaction endpoints
- Unit tests for hooks, components, and tree-building utility (≥ 50% coverage)

### Dependencies

- `marked` + `DOMPurify`: client-side markdown rendering with sanitization — add to `apps/frontend`
- TanStack Query (already installed via bolt 007): `useMutation` optimistic update, `useInfiniteQuery`
- JWT `sub` claim from auth context: compare to `comment.authorId` for edit/delete visibility
- `004-interaction-service` API: all 6 endpoints fully operational

### Technical Approach

**File structure** (feature-based, consistent with bolt 007 patterns):

```
apps/frontend/src/features/interactions/
  api/
    reactions.ts       — typed API calls for GET + POST /reactions
    comments.ts        — typed API calls for GET + POST + PATCH + DELETE /comments
  hooks/
    useReactions.ts    — query + optimistic mutation
    useComments.ts     — infinite query + mutations
  components/
    ReactionsBar.tsx
    CommentThread.tsx  — recursive
    CommentItem.tsx
    CommentComposer.tsx
  utils/
    buildCommentTree.ts — flat array → tree by parentId
  types.ts
  index.ts
```

**Optimistic reaction update**: snapshot previous reactions in `onMutate`, apply delta immediately, rollback in `onError` via TanStack Query context. Invalidate on settle.

**Comment tree**: `buildCommentTree(comments)` produces `CommentNode[]` where each node carries a `children` array. `CommentThread` renders recursively with indent level capped at 3 for readability.

**Markdown rendering**: `marked.parse(body)` → `DOMPurify.sanitize(html)` → `dangerouslySetInnerHTML`. Composer uses a controlled textarea; preview tab swaps to rendered view.

**Access control**: if API returns 403 on reactions/comments GET, hide composer and reaction buttons. Edit/delete menu rendered only when `currentUser.id === comment.authorId`.

**Integration point**: `ContentDetailPage` (from bolt 007) receives `contentId` and renders `<ReactionsBar contentId={...} />` and `<CommentThread contentId={...} />` below the content body.

### Acceptance Criteria

- [ ] `ReactionsBar` displays correct counts from API on load
- [ ] Clicking a reaction updates count optimistically (< 50ms visual feedback); rolls back on error
- [ ] Clicking active reaction removes it (toggle behaviour)
- [ ] `CommentThread` renders flat API response as nested tree (up to 3 levels)
- [ ] `CommentComposer` posts top-level comment; posted comment appears in thread without page reload
- [ ] Reply composer appears inline under target comment; reply is nested correctly
- [ ] Edit inline form pre-fills body; PATCH persists and updates in thread
- [ ] Delete removes comment; if it has replies, author name replaced with "[deleted]"
- [ ] Edit/delete controls invisible to non-authors
- [ ] Markdown rendered in comment body; XSS payload sanitized by DOMPurify
- [ ] `marked` and `DOMPurify` added to `apps/frontend` package.json
- [ ] Unit test coverage ≥ 50%
