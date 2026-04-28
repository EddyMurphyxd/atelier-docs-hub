---
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
unit_type: frontend
default_bolt_type: simple-construction-bolt
phase: inception
status: complete
created: 2026-04-24T12:00:00.000Z
updated: 2026-04-24T12:00:00.000Z
---

# Unit Brief: 002-viewer-ux-ui

## Purpose

All frontend UX improvements targeting non-technical users: layout reflow on content detail page, plain-language labels, discoverable sharing, feedback-first information hierarchy, browse page redesign, and consistent centered layout across non-browse pages.

## Scope

- **ContentDetailPage**: Two-row layout (preview + sidebar top; full-width feedback bottom); breadcrumb; "View full size" modal; "Summary" section rename
- **SharingPanel**: "Share" button rename; viewer "Copy link" affordance; email-only grant input; team name display; explicit Copy button + toast; revoke confirmation
- **ReactionsBar**: Hide zero counts
- **CommentComposer**: Remove markdown jargon; char counter only above 75% limit
- **CommentItem**: Display `authorEmail` instead of `authorId`
- **ContentCard**: Replace Unicode glyphs with Lucide icons; add description excerpt + reaction count
- **BrowsePage**: Redesign cards as "card list with preview strip" style; add list/grid toggle; fix empty state for non-creators
- **Global**: `<CenteredPage>` wrapper component applied to Login, Upload, Search, Connect, Admin pages; `<Toast>` notification component
- **Lucide React**: Add as dependency

## Key Components Modified

| File | Change |
|------|--------|
| [ContentDetailPage.tsx](apps/frontend/src/features/content/ContentDetailPage.tsx) | Two-row layout, breadcrumb, share button, full-size modal |
| [ContentPreview.tsx](apps/frontend/src/features/content/ContentPreview.tsx) | max-height + scroll; "View full size" triggers modal |
| [SharingPanel.tsx](apps/frontend/src/features/sharing/SharingPanel.tsx) | Email input label, team names, copy+toast, revoke confirm |
| [ReactionsBar.tsx](apps/frontend/src/features/interactions/components/ReactionsBar.tsx) | Hide zero counts |
| [CommentComposer.tsx](apps/frontend/src/features/interactions/components/CommentComposer.tsx) | Placeholder text, char counter threshold |
| [CommentItem.tsx](apps/frontend/src/features/interactions/components/CommentItem.tsx) | Show authorEmail |
| [ContentCard.tsx](apps/frontend/src/features/content/ContentCard.tsx) | Icons, description excerpt, reaction count |
| [BrowsePage.tsx](apps/frontend/src/features/content/BrowsePage.tsx) | Card redesign, list/grid toggle, empty state |
| [BriefAnalysisSection.tsx](apps/frontend/src/features/analysis/components/BriefAnalysisSection.tsx) | Rename to "Summary" + disclaimer |
| New: `shared/components/Toast.tsx` | Lightweight toast notification |
| New: `shared/components/CenteredPage.tsx` | Centered max-w-4xl wrapper |
| New: `shared/components/FullSizePreviewModal.tsx` | Full-viewport content modal |

## Assigned Requirements

FR-1, FR-2, FR-3 (display half), FR-4, FR-5, FR-6, FR-7, FR-8, FR-9, FR-10, FR-11, FR-12, FR-13, FR-14, FR-Browse

## Dependencies

- `001-comment-author-api` must complete before implementing author email display
- Lucide React must be added to `apps/frontend/package.json`

## Technical Constraints

- `max-w-4xl` for centered pages (per user decision)
- Modal for full-size preview: reuse `Modal.tsx` with `max-w-screen-xl` override class
- Toast: custom, no new library — use ARIA `role="status"` live region
- No changes to backend API contracts except what `001-comment-author-api` provides

## Success Criteria

- Non-technical viewer can share content (copy link) without opening any panel
- Comments section is full-width below the content, visually prominent
- Zero instances of "user ID", "markdown", "AI Brief" visible in any UI label
- All pages except Browse + Content Detail render in a centered container
- Browse page cards show description excerpt and are recognizable as documents

## Story Summary

- **Total Stories**: 13
- **Must Have**: 10
- **Should Have**: 3
- **Could Have**: 0

### Stories

- [ ] **001-toast-component** — Shared Toast notification component — Must — Planned
- [ ] **002-centered-page-wrapper** — CenteredPage wrapper + apply to Login/Upload/Search/Connect/Admin — Must — Planned
- [ ] **003-content-detail-layout-reflow** — Two-row layout: preview+sidebar top, feedback bottom — Must — Planned
- [ ] **004-content-preview-fullsize-modal** — max-height scroll + "View full size" modal — Must — Planned
- [ ] **005-summary-section-rename** — Rename AI Brief Analysis to Summary + disclaimer — Must — Planned
- [ ] **006-reactions-hide-zero** — Hide reaction count when 0 — Must — Planned
- [ ] **007-comment-composer-plain-language** — Remove markdown jargon; char counter threshold — Must — Planned
- [ ] **008-comment-author-email-display** — Show authorEmail instead of authorId in CommentItem — Must — Planned
- [ ] **009-sharing-panel-ux** — Share button rename; viewer copy-link; email input; toast; revoke confirm — Must — Planned
- [ ] **010-breadcrumb-navigation** — "← All content" breadcrumb on content detail — Must — Planned
- [ ] **011-content-card-icons** — Replace Unicode glyphs with Lucide icons; add excerpt + reaction count — Should — Planned
- [ ] **012-browse-page-redesign** — Card list with preview strip; list/grid toggle — Should — Planned
- [ ] **013-browse-empty-state** — Non-creator empty state with helpful copy + search link — Should — Planned
