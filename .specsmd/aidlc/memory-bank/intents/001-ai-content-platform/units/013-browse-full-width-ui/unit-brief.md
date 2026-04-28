---
unit: 013-browse-full-width-ui
intent: 001-ai-content-platform
phase: inception
status: planned
unit_type: frontend
default_bolt_type: simple-construction-bolt
created: 2026-04-24T09:00:00Z
updated: 2026-04-24T09:00:00Z
---

# Unit Brief: Browse Full-Width UI

## Purpose

Redesign the browse/gallery page and content detail page to be full-width, Loom-inspired layouts that emphasise content density and size. The current layout is too narrow — content cards are small and the user's focus area is cramped. This bolt shifts to a content-first design where the viewport is fully utilised.

## Scope

### In Scope
- Browse page: full-width grid, larger thumbnail cards, no wasted side margins
- Content detail page: full-width header with large preview area, content fills viewport
- Grid density controls: toggle between comfortable (3-col), compact (4-col), and spacious (2-col)
- Loom-inspired card design: dominant thumbnail, title below, minimal chrome overlay
- Responsive: desktop-primary (≥1280px full-width), graceful degradation to 2-col on tablet
- Navigation / top-bar: retained but no sidebar (side chrome eliminated)

### Out of Scope
- Hover-preview video playback on cards (future bolt)
- Dark mode (future bolt)
- Mobile-first layout (desktop-primary for now)
- Any backend changes — purely frontend layout/styling

---

## Assigned Requirements

| FR | Requirement | Priority |
|----|-------------|----------|
| FR-NEW-7 | Browse page: full-width grid with Loom-inspired card density and size | Must |
| FR-NEW-8 | Content detail page: full-width layout with large preview area | Must |
| FR-NEW-9 | Grid density toggle (2/3/4 columns) persisted to localStorage | Should |

---

## Domain Concepts

### Key Pages / Components
| Component | Description |
|-----------|-------------|
| BrowsePage | Full-width grid page — replaces current narrow container |
| ContentCard | Loom-style card: dominant thumbnail, title, author chip, tag row |
| GridDensityToggle | 3-state toggle (spacious/comfortable/compact) stored in localStorage |
| ContentDetailPage | Full-width layout — preview fills 60% of viewport width |

### Key Layout Decisions
| Decision | Detail |
|----------|--------|
| Container | `max-w-none w-full px-6` — removes current `max-w-7xl` constraint |
| Card aspect ratio | 16:9 thumbnail, title + metadata below |
| Detail preview pane | 60vw left / 40vw right (metadata, reactions, comments) on desktop |
| Density default | 3-column (`grid-cols-3`) |

---

## Story Summary

| Metric | Count |
|--------|-------|
| Total Stories | 4 |
| Must Have | 3 |
| Should Have | 1 |
| Could Have | 0 |

### Stories

| Story ID | Title | Priority | Status |
|----------|-------|----------|--------|
| 001-browse-full-width-grid | Browse page full-width grid layout | Must | Planned |
| 002-loom-content-card | Loom-inspired ContentCard component | Must | Planned |
| 003-detail-full-width-layout | Content detail page full-width layout | Must | Planned |
| 004-grid-density-toggle | Grid density toggle (2/3/4 col) with persistence | Should | Planned |

---

## Dependencies

### Depends On
| Unit | Reason |
|------|--------|
| 007-ai-content-platform-ui | Existing browse + detail page scaffold to extend |
| 009-ui-comments-reactions | Comments/reactions panel appears in the redesigned detail page |

### Depended By
| Unit | Reason |
|------|--------|
| None | Terminal frontend unit |

### External Dependencies
| System | Purpose | Risk |
|--------|---------|------|
| Tailwind CSS | Layout utilities | Low |

---

## Technical Context

### Suggested Technology
- Tailwind CSS grid utilities (`grid`, `grid-cols-3`, `gap-4`, `w-full`)
- `clsx` / `cn` for conditional class composition (already in codebase)
- localStorage hook (`useLocalStorage`) for density persistence
- No new dependencies required

### Integration Points
| Integration | Type | Protocol |
|-------------|------|----------|
| Browse API | HTTP (existing) | REST/JSON — no changes |
| Content Detail API | HTTP (existing) | REST/JSON — no changes |

---

## Constraints

- Must not regress existing browse/search/filter functionality
- Must not change any API calls or data fetching logic — layout only
- Tailwind only — no CSS modules or styled-components
- Must reuse existing `ContentCard` data shape; only visual/layout changes

---

## Success Criteria

### Functional
- [ ] Browse page fills full viewport width with no side margins
- [ ] Cards are visually larger and content-dominant (16:9 thumbnails)
- [ ] Content detail page preview pane fills ≥ 55% of viewport width
- [ ] Grid density toggle works and persists across page reloads

### Non-Functional
- [ ] First Contentful Paint regression < 100ms vs current layout
- [ ] No horizontal scroll at 1280px viewport width

### Quality
- [ ] Visual regression: manually verified at 1280, 1440, 1920px
- [ ] No existing test failures introduced

---

## Bolt Suggestions

| Bolt | Type | Stories | Objective |
|------|------|---------|-----------|
| 013-browse-full-width-ui | simple-construction-bolt | 001–004 | Full-width browse + detail redesign |
