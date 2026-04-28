---
id: 003-content-detail-layout-reflow
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 003-content-detail-layout-reflow

## User Story

**As a** viewer reading a document and its discussion
**I want** the comments to appear below the content at full width
**So that** long team discussions have enough horizontal space and I can read content and comments without switching between sidebar panes

## Acceptance Criteria

- [ ] **Given** the content detail page, **When** rendered on desktop (xl+), **Then** row 1 = content preview (left ~70%) + metadata/sharing sidebar (right ~30%); row 2 = full-width reactions + comments section
- [ ] **Given** the right sidebar, **When** rendered, **Then** it contains: breadcrumb, title, description, metadata card, Share button (owner/admin) or Copy link (viewer), Summary section
- [ ] **Given** the feedback row, **When** rendered, **Then** it occupies 100% of page width with generous padding and is visually separated from the top row
- [ ] **Given** mobile viewport, **When** rendered, **Then** layout stacks vertically: preview → metadata → feedback (single column, no horizontal split)

## Technical Notes

- Restructure `ContentDetailPage.tsx`: outer `<div>` is flex-col; top section is `flex-row xl:flex-row`; bottom section is `w-full`
- Right pane no longer contains reactions or comments — they move to bottom row
- Bottom row: `<div className="w-full px-6 py-8 space-y-6">` wrapping `<ReactionsBar>` then `<CommentThread>`
- Keep existing `xl:sticky` on the preview pane

## Dependencies

### Requires
- 001-toast-component (needed by sharing actions in sidebar)

### Enables
- 004-content-preview-fullsize-modal
- 005-summary-section-rename
- 009-sharing-panel-ux
- 010-breadcrumb-navigation

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| No comments yet | Bottom row shows CommentThread empty state at full width |
| Very long title | Wraps naturally in sidebar, no overflow |

## Out of Scope

- Collapsible sidebar
- Pinned comment functionality
