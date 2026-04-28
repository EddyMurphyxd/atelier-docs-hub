---
id: 001-browse-full-width-grid
unit: 013-browse-full-width-ui
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 013-browse-full-width-ui
implemented: false
---

# Story: 001-browse-full-width-grid

## User Story

**As a** content browser
**I want** the browse page to use the full width of my screen
**So that** I can see more content at once and focus on what matters

## Acceptance Criteria

- [ ] **Given** the browse page renders at ≥ 1280px viewport, **When** the grid is displayed, **Then** it spans the full viewport width with only `px-6` padding (no `max-w-7xl` container)
- [ ] **Given** the default grid layout, **When** it renders, **Then** it shows 3 columns (`grid-cols-3`) with `gap-6` between cards
- [ ] **Given** the page renders at 768–1279px (tablet), **When** the grid is displayed, **Then** it falls back to 2 columns (`md:grid-cols-2`)
- [ ] **Given** the existing search bar and filter sidebar, **When** the full-width grid is applied, **Then** filters remain functional and are placed above or in a collapsible panel — not in a fixed side column
- [ ] **Given** the grid is scrolled, **When** the user scrolls down, **Then** the top nav remains sticky and the grid fills below it edge-to-edge

## Technical Notes

- Remove `max-w-7xl mx-auto` wrapper from BrowsePage
- Replace with `w-full px-6` on the page container
- Filter panel moves from fixed left sidebar to a top horizontal filter bar (pill/chip style)
- Grid: `grid grid-cols-2 md:grid-cols-3 gap-6`

## Dependencies

### Requires
- 007-ai-content-platform-ui (existing BrowsePage to modify)

### Enables
- 002-loom-content-card (cards placed into this grid)
- 004-grid-density-toggle (density changes this grid's col count)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Only 1 content item | Single card in top-left of grid; no layout break |
| Empty state | "No content found" message centred in full-width area |
| Very long filter tag list | Filters wrap to second row; no overflow |

## Out of Scope

- Mobile layout (< 768px) — desktop primary only for this bolt
