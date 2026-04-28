---
stage: plan
bolt: 017-viewer-ux-ui
created: 2026-04-26T13:00:00Z
---

## Implementation Plan: 002-viewer-ux-ui

### Objective

Deliver all 9 Must-priority frontend UX improvements for non-technical users: shared Toast + CenteredPage infrastructure, ContentDetailPage two-row layout reflow, full-size preview modal, Summary section rename, reactions polish, comment composer plain language, author email display, and breadcrumb navigation.

### Deliverables

1. `apps/frontend/src/shared/components/Toast.tsx` — new Toast notification + `useToast` hook
2. `apps/frontend/src/shared/components/CenteredPage.tsx` — new centered `max-w-4xl` wrapper
3. `apps/frontend/src/App.tsx` — mount `<ToastContainer>` at root
4. `apps/frontend/src/features/auth/LoginPage.tsx` — wrap in `<CenteredPage>`
5. `apps/frontend/src/features/content/UploadPage.tsx` — wrap in `<CenteredPage>`
6. `apps/frontend/src/features/settings/ConnectPage.tsx` — wrap in `<CenteredPage>`
7. `apps/frontend/src/features/settings/APIKeysPage.tsx` — wrap in `<CenteredPage>` (Search page equivalent)
8. `apps/frontend/src/features/admin/UsersPage.tsx` — wrap in `<CenteredPage>`
9. `apps/frontend/src/features/admin/TeamsPage.tsx` — wrap in `<CenteredPage>`
10. `apps/frontend/src/features/content/ContentDetailPage.tsx` — two-row layout: top row (preview left + sidebar right), bottom row (full-width reactions + comments); breadcrumb "← All content" above title; "Share" button for owners, "Copy link" for viewers
11. `apps/frontend/src/features/content/ContentPreview.tsx` — `max-h-[60vh] overflow-auto` on all non-iframe variants; `max-h-[60vh] overflow-hidden` on iframe; "View full size" overlay button
12. `apps/frontend/src/shared/components/FullSizePreviewModal.tsx` — new modal wrapping `ContentPreview` at `max-w-screen-xl max-h-[90vh]`; extend `Modal.tsx` to accept optional `sizeClass` prop
13. `apps/frontend/src/features/analysis/components/BriefAnalysisSection.tsx` — heading → "Summary"; disclaimer below heading; remove "AI" from all copy
14. `apps/frontend/src/features/interactions/components/ReactionsBar.tsx` — hide count span when count === 0
15. `apps/frontend/src/features/interactions/components/CommentComposer.tsx` — default placeholder → "Share your thoughts…"; char counter only when body.length ≥ 1500
16. `apps/frontend/src/features/interactions/components/CommentThread.tsx` — update placeholder to remove "markdown"
17. `apps/frontend/src/features/interactions/types.ts` — add `authorEmail?: string` to `Comment` interface
18. `apps/frontend/src/features/interactions/components/CommentItem.tsx` — display `authorEmail` instead of `authorId`

### Dependencies

- `001-comment-author-api` (bolt 016) — complete ✅ — `authorEmail` is now returned by backend
- No new npm dependencies — Tailwind transitions handle Toast animation; Modal.tsx is already available

### Build Order

Toast → CenteredPage → ContentDetailPage layout + breadcrumb → ContentPreview max-height → FullSizePreviewModal → Modal.tsx sizeClass prop → Summary rename → ReactionsBar → CommentComposer → CommentThread → Comment type → CommentItem

### Technical Approach

**Toast**: Context-based — `ToastContext` provides `showToast(msg)`. Single `<ToastContainer>` in `App.tsx` renders the active toast. Tailwind `transition-opacity` handles fade. `role="status" aria-live="polite"` for a11y.

**CenteredPage**: Thin wrapper — `<div className="max-w-4xl mx-auto w-full px-6">{children}</div>`. Applied directly in page components, not in router.

**ContentDetailPage layout**: Change outer `flex flex-col xl:flex-row` to `flex flex-col`. Row 1: `flex flex-col xl:flex-row`. Left pane = `xl:w-[70%]` with preview (relative-positioned for overlay button). Right pane = `xl:w-[30%]` containing breadcrumb + title + metadata + share + summary. Row 2: `w-full px-6 py-8` containing ReactionsBar then CommentThread (full-width).

**ContentPreview**: Wrap each rendered content variant root `div` with `relative` + `max-h-[60vh] overflow-auto` (or `overflow-hidden` for iframe). Absolute-positioned "View full size" button at top-right corner.

**FullSizePreviewModal**: New component using `Modal` with a `sizeClass="max-w-screen-xl"` prop. Modal.tsx inner `div` changed from hard-coded `max-w-lg` to `${sizeClass ?? 'max-w-lg'}`. Modal height: `max-h-[90vh] overflow-auto` on the content wrapper inside.

**Summary rename**: Replace all string instances of "AI Brief Analysis", "AI analysis", "Analysis" heading labels in `BriefAnalysisSection.tsx` with "Summary". Add disclaimer `<p>` after heading. Remove "AI" from loading/error copy.

**ReactionsBar**: `{count > 0 && <span>…</span>}` instead of `<span>{count}</span>`.

**CommentComposer**: Default `placeholder` → `"Share your thoughts…"`. Counter: render `{body.length >= 1500 && <span>…</span>}`.

**CommentItem**: Author label: `{isDeleted ? '[deleted]' : (node.authorEmail ?? node.authorId)}`.

### Acceptance Criteria

- [ ] Toast visible 2s then fades, ARIA live region present
- [ ] Login/Upload/Search(APIKeys)/Connect/Users/Teams pages centered at max-w-4xl
- [ ] Browse and ContentDetail remain full-width
- [ ] Content detail: preview+sidebar top row; reactions+comments full-width bottom row
- [ ] "← All content" breadcrumb navigates to /browse
- [ ] Preview pane has max-h scroll; "View full size" button opens modal
- [ ] Modal opens at near-full viewport; Escape closes it
- [ ] "Summary" heading; "Generated automatically — may contain mistakes." disclaimer
- [ ] Zero reaction counts are hidden (button still visible)
- [ ] Comment composer default placeholder has no "markdown" word
- [ ] Char counter appears only when ≥ 1500 characters
- [ ] CommentItem shows email address instead of UUID
