---
id: 009-sharing-panel-ux
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 018-viewer-ux-ui-sharing
implemented: true
---

# Story: 009-sharing-panel-ux

## User Story

**As a** content creator or admin
**I want** sharing to feel like sharing (not "managing access")
**So that** I intuitively know how to give someone access to my content

## Acceptance Criteria

- [ ] **Given** the owner/admin view of a content detail page, **When** the Share button is visible, **Then** its label reads "Share" (not "Manage access")
- [ ] **Given** any authenticated viewer (not owner/admin), **When** viewing a content detail page, **Then** a "Copy link" icon button is visible that copies `window.location.href` to clipboard and shows a toast "Link copied"
- [ ] **Given** the SharingPanel Grant Access section, **When** the USER type is selected, **Then** the input placeholder reads "Email address" (not "Email or user ID")
- [ ] **Given** the SharingPanel Grant Access section, **When** the TEAM type is selected, **Then** the input shows a select/typeahead of team names the user belongs to or all teams (admin), not a raw Team ID field
- [ ] **Given** a shareable link is generated, **When** the link URL appears, **Then** a "Copy" button is shown beside the read-only input; clicking it copies the URL and shows toast "Link copied"
- [ ] **Given** a Revoke button in the grants list, **When** clicked once, **Then** it shows inline confirmation "Revoke? Confirm / Cancel" before executing
- [ ] **Given** the Revoke confirmation, **When** "Cancel" is clicked, **Then** state returns to normal without any API call

## Technical Notes

- Rename button in `ContentDetailPage.tsx`: `className="btn-ghost..."` button text → "Share"
- Add viewer "Copy link" button: show for all `!canManage` users; uses `navigator.clipboard.writeText(window.location.href)` then `showToast("Link copied")`
- SharingPanel: change USER placeholder to "Email address"; TEAM input: fetch `/teams` or use a pre-loaded list, render as `<select>` (simple approach)
- Generated link copy: add `<button onClick={() => { navigator.clipboard.writeText(linkUrl); showToast("Link copied"); }}>Copy</button>` beside the read-only input
- Revoke confirm: per-grant local state `confirmingRevoke: string | null`; when set to a grant ID, show "Revoke? Confirm / Cancel" inline for that row

## Dependencies

### Requires
- 001-toast-component
- 003-content-detail-layout-reflow

### Enables
- N/A

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Clipboard API unavailable (insecure context) | "Copy link" shows URL in a prompt() or input for manual copy |
| No teams available for TEAM grant | Select shows empty state "No teams available" |
| Owner views page | Only "Share" button visible (no "Copy link" — or show both) |

## Out of Scope

- Team ID input removal from backend (backend still accepts ID or email)
- Custom expiry date for viewer copy-link (uses default page URL only)
