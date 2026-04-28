---
id: 002-loom-content-card
unit: 013-browse-full-width-ui
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 013-browse-full-width-ui
implemented: false
---

# Story: 002-loom-content-card

## User Story

**As a** content browser
**I want** each content card to have a large, dominant thumbnail with minimal chrome
**So that** I can quickly recognise and identify content visually, like I do in Loom

## Acceptance Criteria

- [ ] **Given** a content item with a thumbnail/preview, **When** the card renders, **Then** the thumbnail occupies 100% of card width at 16:9 aspect ratio
- [ ] **Given** a content item without a thumbnail (e.g. text/code), **When** the card renders, **Then** a content-type icon is shown on a coloured background at the same 16:9 aspect ratio
- [ ] **Given** the card renders, **When** the title and metadata are displayed, **Then** they appear below the thumbnail (not overlaid): title (1 line, truncated), author avatar + name, and up to 3 tag chips
- [ ] **Given** the user hovers a card, **When** hover state activates, **Then** the card has a subtle shadow lift and the title underlines — no other overlay
- [ ] **Given** the user clicks a card, **When** it is clicked, **Then** they are navigated to the content detail page (same as existing behaviour)

## Technical Notes

- Replace existing `ContentCard` component (or extend via props) — do not create a parallel component
- Thumbnail: `<img>` with `aspect-video` Tailwind class + `object-cover`
- Fallback icon: content-type → icon map (already used elsewhere in the codebase)
- Title: `line-clamp-1` for overflow
- Author: small avatar (24px) + name truncated to 120px max
- Tags: max 3 chips; `+N more` if more exist

## Dependencies

### Requires
- 001-browse-full-width-grid (card placed inside this grid)

### Enables
- None directly (terminal visual component)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Title is 200+ characters | `line-clamp-1` truncates with ellipsis |
| No tags on content | Tag row not rendered (no empty row) |
| Thumbnail URL 404s | Falls back to content-type icon |
| Card in 2-col layout | Card scales correctly; thumbnail remains 16:9 |

## Out of Scope

- Hover video preview / autoplay (future bolt)
- Reaction counts overlaid on the card (kept below in metadata strip if added later)
