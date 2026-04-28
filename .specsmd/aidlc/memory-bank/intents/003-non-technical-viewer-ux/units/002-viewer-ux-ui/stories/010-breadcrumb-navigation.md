---
id: 010-breadcrumb-navigation
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 010-breadcrumb-navigation

## User Story

**As a** viewer who has navigated to a content detail page
**I want** a visible "back" link at the top of the page
**So that** I can easily return to the browse list without using the browser back button

## Acceptance Criteria

- [ ] **Given** the content detail page, **When** rendered, **Then** a "← All content" link appears at the top of the right-side pane (or above the title in the sidebar)
- [ ] **Given** clicking "← All content", **When** navigated, **Then** the user is taken to `/browse`
- [ ] **Given** mobile viewport, **When** page renders, **Then** breadcrumb is visible at the top of the stacked layout

## Technical Notes

- Add `<Link to="/browse" className="text-sm text-ink-muted hover:text-ink flex items-center gap-1">← All content</Link>` at top of right pane in `ContentDetailPage.tsx`, above the title block
- No dynamic "back" logic needed — always goes to `/browse`

## Dependencies

### Requires
- 003-content-detail-layout-reflow

### Enables
- N/A

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| User arrived via direct link (no browse history) | "← All content" still shows and goes to /browse |

## Out of Scope

- Dynamic breadcrumb trail (e.g., "Home > Team > Document")
- Back-to-search breadcrumb
