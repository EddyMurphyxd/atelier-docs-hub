---
stage: implement
bolt: 018-viewer-ux-ui-sharing
created: 2026-04-26T14:30:00Z
---

## Implementation Walkthrough: 018-viewer-ux-ui-sharing

### Summary

Two files changed. SharingPanel was fully rewritten replacing SlideOver with the centered Modal component, adding team name select, inline revoke confirmation, and toast-based link copy. ContentDetailPage gained a viewer "Copy link" button visible to non-owner/non-admin users.

### Structure Overview

SharingPanel now imports Modal and useToast from shared infrastructure (both available from bolt 017). The teams list is fetched via the existing `listTeams` admin API call when the panel is open. Per-grant revoke confirmation uses local `confirmingRevoke` state — no API changes required.

### Completed Work

- [x] `apps/frontend/src/features/sharing/SharingPanel.tsx` — full rewrite: SlideOver → Modal (`max-w-xl`); title "Share"; USER grant placeholder "Email address"; TEAM grant as `<select>` from `listTeams()`; generated link gets explicit "Copy" button + `showToast("Link copied")`; revoke shows inline "Revoke? Confirm / Cancel" before executing; `copied` state removed in favour of toast
- [x] `apps/frontend/src/features/content/ContentDetailPage.tsx` — imported `useToast`; added `handleCopyLink` function (clipboard API with `window.prompt` fallback); metadata card now always shows the share/copy-link row: owners/admins see "Share" button, viewers see "Copy link" button

### Key Decisions

- **Always render the share row**: Previously the entire `mt-4 pt-4 border-t` block was gated on `canManage`. Now it always renders so viewers also get a "Copy link" affordance. The "Publish" button remains owner/admin-only inside the block.
- **Team select from admin API**: `listTeams()` is already available and returns all teams. This works for admins; for non-admin users the list may be restricted by backend ACL, which is acceptable — we only expose what the API returns.
- **Toast replaces `copied` state**: Removed the `copied` / `setCopied` pattern entirely. `showToast("Link copied")` is cleaner and consistent with the rest of the app.
- **`granteeInput` replaces `granteeId`**: Renamed for clarity since the same field serves both email (USER) and team ID (TEAM via select) inputs.

### Deviations from Plan

- None — all planned changes delivered.

### Dependencies Added

- None — no new npm packages.

### Developer Notes

- `tsc --noEmit` passes with 0 errors.
- The `window.prompt` clipboard fallback is intentional for insecure contexts (HTTP) per the story's edge case spec.
- Team select clears `granteeInput` when toggling between USER/TEAM modes to prevent stale values.
