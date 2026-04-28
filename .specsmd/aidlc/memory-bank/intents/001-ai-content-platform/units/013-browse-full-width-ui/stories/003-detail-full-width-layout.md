---
id: 003-detail-full-width-layout
unit: 013-browse-full-width-ui
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 013-browse-full-width-ui
implemented: false
---

# Story: 003-detail-full-width-layout

## User Story

**As a** content viewer on the detail page
**I want** the preview to fill as much of my screen as possible
**So that** I can focus on the content itself without wasted whitespace

## Acceptance Criteria

- [ ] **Given** the content detail page renders at ≥ 1280px, **When** the layout is displayed, **Then** the preview pane occupies ~60% of viewport width (left) and the metadata/interactions panel occupies ~40% (right), both full height below the nav
- [ ] **Given** the layout, **When** the preview is an image, **Then** it renders `object-contain` within the pane — no cropping, full image visible
- [ ] **Given** the layout, **When** the metadata panel (right) is taller than the viewport, **Then** it scrolls independently (sticky preview pane)
- [ ] **Given** the detail page removes the old narrow container, **When** reactions, comments, and "Brief Analysis" sections are shown, **Then** they all appear in the right-hand panel below the metadata
- [ ] **Given** viewport 768–1279px (tablet), **When** the detail page renders, **Then** layout stacks vertically: preview full-width top, metadata below

## Technical Notes

- Layout: `flex flex-row` at ≥ 1280px with `w-[60%]` / `w-[40%]`; `flex-col` below
- Preview pane: `sticky top-16 h-[calc(100vh-4rem)]` so it stays in view while right panel scrolls
- Right panel: `overflow-y-auto h-[calc(100vh-4rem)]`
- Remove existing `max-w-3xl` or `max-w-5xl` wrapper from ContentDetailPage
- `BriefAnalysisSection` (from 011) rendered in right panel below description, above reactions

## Dependencies

### Requires
- 007-ai-content-platform-ui (existing ContentDetailPage to modify)
- 009-ui-comments-reactions (reactions/comments panel already built)

### Enables
- None (terminal layout story)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| PDF preview in left pane | PDF viewer fills pane; scrolls independently |
| Code file preview | Syntax-highlighted code block, scrollable within pane |
| Very long description | Right panel scrolls; preview remains sticky |
| Content with no thumbnail/preview | Preview pane shows content-type placeholder at full size |

## Out of Scope

- Fullscreen preview mode (future bolt)
- Side-by-side diff view for code (future bolt)
