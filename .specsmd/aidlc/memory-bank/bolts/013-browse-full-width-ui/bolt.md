---
id: 013-browse-full-width-ui
unit: 013-browse-full-width-ui
intent: 001-ai-content-platform
type: simple-construction-bolt
status: complete
stories:
  - 001-browse-full-width-grid
  - 002-loom-content-card
  - 003-detail-full-width-layout
  - 004-grid-density-toggle
created: 2026-04-24T09:00:00Z
started: 2026-04-24T12:30:00Z
completed: 2026-04-24T13:00:00Z
current_stage: complete
stages_completed: [plan, implement, test]

requires_bolts:
  - 007-ai-content-platform-ui
  - 009-ui-comments-reactions
enables_bolts: []
requires_units:
  - 007-ai-content-platform-ui
  - 009-ui-comments-reactions
blocks: false

complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 1
---

# Bolt: 013-browse-full-width-ui

## Overview

Redesigns the browse page and content detail page to use full-viewport-width layouts inspired by Loom. Large 16:9 thumbnail cards, no `max-w-*` container constraints, and a sticky preview pane on the detail page. A grid density toggle (2/3/4 col) persists to localStorage. Pure frontend — no API or backend changes.

## Objective

Replace the narrow centered layout on BrowsePage and ContentDetailPage with full-width designs. Modify or replace `ContentCard` with a Loom-style dominant-thumbnail card. Implement grid density toggle.

## Stories Included

- **001-browse-full-width-grid**: Browse page full-width grid layout (Must)
- **002-loom-content-card**: Loom-inspired ContentCard component (Must)
- **003-detail-full-width-layout**: Content detail page full-width layout (Must)
- **004-grid-density-toggle**: Grid density toggle (2/3/4 col) with persistence (Should)

## Bolt Type

**Type**: simple-construction-bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Implementation plan → `implementation-plan.md`
- [ ] **2. Implement**: Code → `apps/frontend/src/features/browse/` + `apps/frontend/src/features/content/`
- [ ] **3. Test & Verify**: Visual verification + test report → `test-walkthrough.md`

## Dependencies

### Requires
- **007-ai-content-platform-ui** (Required): BrowsePage + ContentDetailPage scaffold — Completed ✅
- **009-ui-comments-reactions** (Required): Comments/reactions panel appears in redesigned detail page — Completed ✅

### Enables
- None (terminal bolt)

### Cross-Unit Dependencies
- None beyond the above

## Success Criteria

- [ ] Browse page is full-width with no horizontal scroll at 1280px+
- [ ] Cards show 16:9 thumbnails, Loom-style minimal chrome
- [ ] Detail page preview occupies ≥ 55% viewport width; right panel scrolls independently
- [ ] Grid density toggle persists across navigation
- [ ] No regressions in existing browse/search/filter functionality
- [ ] Manually verified at 1280, 1440, 1920px viewport widths

## Notes

- Pure layout/styling bolt — no data fetching changes
- Tailwind only; no new CSS modules or dependencies
- Filter sidebar becomes a horizontal filter bar (pill/chip style) above the grid
