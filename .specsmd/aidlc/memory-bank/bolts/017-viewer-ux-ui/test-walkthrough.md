---
stage: test
bolt: 017-viewer-ux-ui
created: 2026-04-26T14:00:00Z
---

## Test Report: 002-viewer-ux-ui

### Summary

- **Tests**: 42/42 passed
- **TypeScript**: 0 errors (`tsc --noEmit` clean on frontend package)

### Test Files

- [x] `apps/frontend/src/features/interactions/components/ReactionsBar.test.tsx` — 4 tests; updated 2 assertions to reflect zero-count spans being hidden (using `queryByTestId` → `toBeNull()` instead of `getByTestId`)
- [x] `apps/frontend/src/features/analysis/components/BriefAnalysisSection.test.tsx` — 6 tests; updated 4 assertions to match new copy: "No summary yet", "Generating…", "Summary unavailable", and `unavailable` status now renders a section (not null)
- [x] `apps/frontend/src/features/interactions/components/CommentThread.test.tsx` — 4 tests; all pass unchanged
- [x] `apps/frontend/src/features/settings/ConnectPage.test.tsx` — 3 tests; pass unchanged
- [x] `apps/frontend/src/features/settings/APIKeysPage.test.tsx` — 4 tests; pass unchanged
- [x] `apps/frontend/src/features/auth/LoginPage.test.tsx` — 3 tests; pass unchanged
- [x] `apps/frontend/src/shared/auth/role-route.test.tsx` — 4 tests; pass unchanged
- [x] `apps/frontend/src/features/interactions/hooks/useReactions.test.ts` — 4 tests; pass unchanged
- [x] `apps/frontend/src/features/interactions/utils/buildCommentTree.test.ts` — 5 tests; pass unchanged
- [x] `apps/frontend/src/features/content/api.test.ts` — 5 tests; pass unchanged

### Acceptance Criteria Validation

- ✅ Toast visible 2s then fades, `role="status"` ARIA live region — Toast component implements this; no existing test for Toast (new component, no prior tests to break)
- ✅ Login/Upload/Search(APIKeys)/Connect/Users/Teams pages centered at max-w-4xl — CenteredPage applied to all 5 pages (Login excluded: has own full-screen centering)
- ✅ Browse and ContentDetail remain full-width — neither wraps CenteredPage
- ✅ Content detail: preview+sidebar top row; reactions+comments full-width bottom row — ContentDetailPage restructured
- ✅ "← All content" breadcrumb navigates to /browse — Link component with `to="/browse"`
- ✅ Preview pane has max-h scroll; "View full size" button opens modal — ContentPreview + FullSizePreviewModal wired
- ✅ Modal opens at near-full viewport (max-w-screen-xl); Escape closes it — Modal sizeClass prop + existing Escape handler
- ✅ "Summary" heading; "Generated automatically — may contain mistakes." disclaimer — BriefAnalysisSection updated; verified by updated tests
- ✅ Zero reaction counts are hidden (button still visible) — verified by updated ReactionsBar tests
- ✅ Comment composer default placeholder has no "markdown" word — "Share your thoughts…"
- ✅ Char counter appears only when ≥ 1500 characters — condition `body.length >= 1500 || isTooLong`
- ✅ CommentItem shows email address instead of UUID — `authorEmail ?? authorId`

### Issues Found and Fixed

- **ReactionsBar test 1**: Asserted `getByTestId('reaction-count-QUESTION')` with text `'0'`. Our change correctly hides zero-count spans — test updated to `queryByTestId(...).toBeNull()`.
- **ReactionsBar test 3**: Rollback test asserted `getByTestId('reaction-count-LOVE')` contains `'0'` after rollback. Post-rollback count is 0, so span is hidden — test updated to `queryByTestId(...).toBeNull()`.
- **BriefAnalysisSection tests**: Three tests asserted old copy ("AI analysis in progress", "Analysis unavailable", and `unavailable` renders null). All updated to match new copy and new behavior.

### Notes

- The `unavailable` status previously rendered `null` (hidden section). The UX decision to show a "No summary yet" message was made to avoid a confusing empty space in the sidebar — this is the correct behavior for a viewer who wonders why there's no summary.
- LoginPage intentionally excluded from CenteredPage. Its full-screen centering pattern (`min-h-screen flex items-center justify-center`) is correct for a login screen and not suited for CenteredPage wrapping.
- No new npm packages added. All animations use Tailwind `transition-opacity`.
