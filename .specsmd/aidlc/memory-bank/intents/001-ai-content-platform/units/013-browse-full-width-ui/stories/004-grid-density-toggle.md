---
id: 004-grid-density-toggle
unit: 013-browse-full-width-ui
intent: 001-ai-content-platform
status: draft
priority: should
created: 2026-04-24T09:00:00Z
assigned_bolt: 013-browse-full-width-ui
implemented: false
---

# Story: 004-grid-density-toggle

## User Story

**As a** content browser
**I want** to switch between grid density modes
**So that** I can tune how much content I see at once based on my preference

## Acceptance Criteria

- [ ] **Given** the browse page, **When** it renders, **Then** a density toggle control is visible in the top-right of the browse header with 3 states: spacious (2-col), comfortable (3-col, default), compact (4-col)
- [ ] **Given** the user selects a density, **When** they click the toggle, **Then** the grid re-renders at the new column count without a page reload
- [ ] **Given** the user selects a density and navigates away then back, **When** the page reloads, **Then** the previously selected density is restored (localStorage key: `browse-grid-density`)
- [ ] **Given** viewport < 1280px, **When** the density toggle is rendered, **Then** it is hidden — responsive breakpoints handle density automatically

## Technical Notes

- Toggle: three icon buttons (e.g. `GridIcon2`, `GridIcon3`, `GridIcon4`) grouped in a `div` with `gap-1`
- `useLocalStorage('browse-grid-density', 'comfortable')` custom hook
- Density → Tailwind class map: `{ spacious: 'grid-cols-2', comfortable: 'grid-cols-3', compact: 'grid-cols-4' }`
- Active state: toggle button has `bg-gray-200` ring; inactive: transparent
- Hidden on tablet: `hidden xl:flex`

## Dependencies

### Requires
- 001-browse-full-width-grid (grid must exist to control)

### Enables
- None (terminal enhancement)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| localStorage unavailable (private mode) | Default 3-col used; no error thrown |
| 4-col layout with very long titles | `line-clamp-1` prevents overflow |

## Out of Scope

- List view (vs grid view) toggle — not requested
- Saving density preference to user profile on backend
