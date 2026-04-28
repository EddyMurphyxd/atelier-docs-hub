---
stage: plan
bolt: 018-viewer-ux-ui-sharing
created: 2026-04-26T14:10:00Z
---

## Implementation Plan: 018-viewer-ux-ui-sharing

### Objective

Overhaul the sharing UX: convert SharingPanel from SlideOver to a centered Modal, add a viewer "Copy link" button on the content detail page, replace the raw Team ID input with a team name select, add explicit "Copy" button for generated links with toast, and add inline revoke confirmation.

### Deliverables

1. `apps/frontend/src/features/sharing/SharingPanel.tsx` — full rewrite:
   - Use `Modal` (centered) instead of `SlideOver`
   - USER grant input: placeholder "Email address"
   - TEAM grant input: `<select>` populated from `listTeams()` (admin API), not raw ID field
   - Generated link: read-only input + "Copy" button that calls `showToast("Link copied")`; replace old `copied` state with toast
   - Revoke: per-grant inline confirm state (`confirmingRevoke: string | null`) — show "Revoke? Confirm / Cancel" before executing

2. `apps/frontend/src/features/content/ContentDetailPage.tsx` — add viewer "Copy link" button:
   - For users where `!canManage`: show a "Copy link" button in the metadata card section (below tags, above the card bottom border)
   - On click: `navigator.clipboard.writeText(window.location.href)` → `showToast("Link copied")`
   - Clipboard fallback: if `navigator.clipboard` is unavailable, show a `window.prompt` with the URL

### Dependencies

- `useToast` hook (from bolt 017 Toast.tsx) — available ✅
- `Modal` component with `sizeClass` prop (from bolt 017) — available ✅
- `listTeams` from `apps/frontend/src/features/admin/api.ts` — available ✅
- `lookupUserByEmail` from sharing/api.ts already resolves email → ID for USER grants ✅

### Technical Approach

**SharingPanel → Modal**: Replace `<SlideOver>` with `<Modal open={open} onClose={onClose} title="Share">`. Use `sizeClass="max-w-xl"` for comfortable width.

**TEAM input as select**: Add a `useQuery` inside `SharingPanel` calling `listTeams()` when `granteeType === 'TEAM'`. Render a `<select>` mapping `team.id → team.name`. On select, `setGranteeId(team.id)`. If no teams, show "No teams available".

**Link copy toast**: Remove `copied` / `setCopied` state. In `linkMut.onSuccess`, call `showToast("Link copied")` directly after writing to clipboard. The explicit "Copy" button beside the read-only input also calls `showToast("Link copied")`.

**Revoke confirm**: Add `const [confirmingRevoke, setConfirmingRevoke] = useState<string | null>(null)`. For each grant row: if `confirmingRevoke === g.id`, render `"Revoke? "` + `<button onClick=confirm>` + `<button onClick=cancel>`. Otherwise render normal "Revoke" button that calls `setConfirmingRevoke(g.id)`.

**Viewer Copy link button**: In `ContentDetailPage.tsx`, add inside the metadata card `{!canManage && <button onClick={handleCopyLink}>Copy link</button>}`. The `handleCopyLink` function needs `showToast` from `useToast()`.

### Acceptance Criteria

- [ ] "Share" button visible for owner/admin; panel opens as centered modal titled "Share"
- [ ] Viewer (non-owner/non-admin) sees "Copy link" button; clicking copies URL + toast "Link copied"
- [ ] USER grant input placeholder is "Email address"
- [ ] TEAM grant shows team name select (not raw ID input)
- [ ] Generated link has explicit "Copy" button; clicking shows toast "Link copied"
- [ ] Revoke shows inline confirm before executing
- [ ] Revoke "Cancel" restores normal state without API call
