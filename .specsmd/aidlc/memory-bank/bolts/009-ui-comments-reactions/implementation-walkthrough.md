---
stage: implement
bolt: 009-ui-comments-reactions
created: 2026-04-23T09:40:00Z
---

## Implementation Walkthrough: UI Comments & Reactions

### Summary

Added the `interactions` feature to the frontend, wiring the live `004-interaction-service` API into the Content Detail page. Users can now react (😍 / 👍 / ❓) with optimistic updates, and read / post / reply / edit / delete threaded comments with markdown support.

### Structure Overview

Feature-based folder matching existing conventions in `apps/frontend/src/features/`. Split into four layers: typed API wrappers, TanStack Query hooks (with optimistic reaction state), presentational components, and a shared tree-building utility. Wired into `ContentDetailPage` via the feature's barrel export.

### Completed Work

- [x] `apps/frontend/src/features/interactions/types.ts` — domain types (`ReactionEmoji`, `ReactionSummary`, `Comment`, `CommentNode`) and display/label/order constants
- [x] `apps/frontend/src/features/interactions/api/reactions.ts` — typed wrappers for `GET/POST/DELETE /api/v1/content/:id/reactions`
- [x] `apps/frontend/src/features/interactions/api/comments.ts` — typed wrappers for `GET/POST/PATCH/DELETE /api/v1/content/:id/comments[/:commentId]`
- [x] `apps/frontend/src/features/interactions/utils/buildCommentTree.ts` — flat → tree transform, sibling sort by `createdAt`, capped render depth of 3
- [x] `apps/frontend/src/features/interactions/utils/buildCommentTree.test.ts` — 5 tests covering empty, nesting, sort, depth cap, orphan handling
- [x] `apps/frontend/src/features/interactions/hooks/useReactions.ts` — query + mutation with optimistic snapshot/rollback via TanStack Query `onMutate`/`onError`/`onSettled`
- [x] `apps/frontend/src/features/interactions/hooks/useReactions.test.ts` — 4 tests covering the pure `applyOptimistic` reducer
- [x] `apps/frontend/src/features/interactions/hooks/useComments.ts` — list query + post/edit/remove mutations that invalidate on success
- [x] `apps/frontend/src/features/interactions/components/ReactionsBar.tsx` — three-button reaction group; hides on 403; `aria-pressed` and `aria-label` per button
- [x] `apps/frontend/src/features/interactions/components/CommentComposer.tsx` — markdown textarea with write/preview toggle, char counter, submit/cancel
- [x] `apps/frontend/src/features/interactions/components/CommentItem.tsx` — single comment with author/timestamp header, sanitized-body render, inline reply/edit, delete with confirm, recursive children
- [x] `apps/frontend/src/features/interactions/components/CommentThread.tsx` — top-level composer + recursive thread; loading/empty/error states
- [x] `apps/frontend/src/features/interactions/index.ts` — barrel export (`ReactionsBar`, `CommentThread`)
- [x] `apps/frontend/src/features/content/ContentDetailPage.tsx` — replaced the placeholder engagement section with the live `ReactionsBar` + `CommentThread`

### Key Decisions

- **No client-side DOMPurify** — deviation from the plan. The backend already returns a `sanitizedBody` field produced by `sanitize-html` (see `apps/backend/src/infrastructure/interaction/sanitizer/marked-sanitize-html.sanitizer.ts`). Double-sanitizing would be redundant and could strip safe HTML the server already vetted. The frontend trusts the server boundary and renders `sanitizedBody` directly via `dangerouslySetInnerHTML`. The `CommentComposer`'s live preview still uses `marked` alone — preview never persists and never leaves the user's own browser, so XSS against self is not a meaningful threat.
- **Optimistic update as a pure reducer** — `applyOptimistic(prev, emoji)` is exported via `__test__` so it can be unit-tested without mounting a QueryClient. Keeps the mutation handler thin and the core logic verifiable.
- **Flat list query, tree in memory** — the backend returns a flat `Comment[]`. `buildCommentTree` runs on every render from cache, which is cheap for v1 (unit brief says ≤100 comments). No need for `useInfiniteQuery` yet — the endpoint doesn't paginate; adding pagination would be a backend change outside this bolt's scope.
- **Max render depth of 3** — visual cap, not a server constraint (server allows depth 5). Deeper replies still post and render, just clamped at indent level 3 so the thread doesn't become unreadable on narrow viewports.
- **403 hides the feature** — `ReactionsBar` and `CommentThread` render `null` on 403 instead of showing an access-denied message. The parent page already handles content-level 403; duplicating it here would clutter the UI.
- **Confirm dialog via `window.confirm`** — matches the minimalism of the existing codebase (no Modal for destructive comment deletes; keeps the bolt additive and avoids introducing a new dialog pattern).

### Deviations from Plan

- Dropped DOMPurify dependency — backend already sanitizes server-side and returns `sanitizedBody`. Plan called for defence-in-depth client sanitization, but after surveying the backend that became a redundant second pass (still safe since `sanitize-html` runs on the server).
- Dropped `useInfiniteQuery` / cursor pagination — the live endpoint returns a flat array, not a page. Adding cursor semantics would require a backend change.
- Used `window.confirm` for delete confirmation instead of the shared `Modal` — simpler and consistent with the "no new design primitives" constraint in the bolt notes.

### Dependencies Added

- No new package dependencies. `marked` was already present for markdown rendering; `@tanstack/react-query` and `jwt-decode` were already wired by bolt 007.

### Developer Notes

- Reaction cache key: `['reactions', contentId]`. Comments cache key: `['comments', contentId]`.
- The composer's preview uses `marked` directly on raw input — this is preview-only for the author; posted bodies always round-trip through the server's `sanitize-html` before any other user sees them.
- `CommentItem` shows the raw `authorId` as the display name. A follow-up bolt should hydrate author display names (the API doesn't include them today); leaving raw IDs is consistent with `SharingPanel`'s current behavior for grants.
- `MAX_BODY = 2000` in the composer mirrors the backend's schema limit; the char counter turns red past the threshold but the server is the authority.
