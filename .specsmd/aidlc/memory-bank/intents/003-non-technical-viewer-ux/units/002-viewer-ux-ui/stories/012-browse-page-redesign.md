---
id: 012-browse-page-redesign
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: draft
priority: should
created: 2026-04-24T12:00:00Z
assigned_bolt: 018-viewer-ux-ui-sharing
implemented: false
---

# Story: 012-browse-page-redesign

## User Story

**As a** user browsing a documents hub
**I want** content cards that feel like documents — with a title, excerpt, and metadata — not icon placeholders
**So that** I can quickly judge whether a piece of content is relevant to me without opening it

## Acceptance Criteria

- [ ] **Given** the browse page, **When** there are content items, **Then** cards display: kind icon, title, 2-line description excerpt, tags (max 3), date, and total reaction count
- [ ] **Given** a card with no description, **When** rendered, **Then** the excerpt area is omitted gracefully (no blank space)
- [ ] **Given** the browse page header area, **When** rendered, **Then** a list/grid toggle is visible (two icon buttons: grid and list views)
- [ ] **Given** the grid toggle is active (default), **When** rendered, **Then** cards display in the existing responsive grid
- [ ] **Given** the list toggle is active, **When** rendered, **Then** cards display as full-width rows: icon (small) · title + excerpt · tags · date · reaction count — all on one row
- [ ] **Given** a user selects list or grid view, **When** they navigate away and return, **Then** the preference is remembered (localStorage)

## Technical Notes

- Extend `Content` type (or API response) to include `reactionCount: number` — check if this is already returned; if not, add to `/content` list endpoint or compute on frontend from existing data
- Card redesign in `ContentCard.tsx`: taller cards, description line, reaction count badge
- List view: new `ContentListRow.tsx` component — horizontal layout, same data
- Toggle state: `useState` with `localStorage` persistence via a small custom hook `useViewPreference`
- Reaction count: if not in API response, defer to Could or add as a separate concern

## Dependencies

### Requires
- 011-content-card-icons (icons used in both views)

### Enables
- 013-browse-empty-state

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| All items have no description | Cards render title + tags only — no blank excerpt area |
| Single item in list | Renders as a single full-width row |
| localStorage unavailable | Defaults to grid view silently |

## Out of Scope

- Sorting / filtering controls (separate backlog item)
- Infinite scroll (keep Load More button)
- Thumbnail image previews for IMAGE kind
