---
id: 013-browse-empty-state
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: draft
priority: should
created: 2026-04-24T12:00:00Z
assigned_bolt: 018-viewer-ux-ui-sharing
implemented: false
---

# Story: 013-browse-empty-state

## User Story

**As a** non-creator user who lands on an empty browse page
**I want** to see a helpful message telling me what to do next
**So that** I don't think the app is broken or that I'm in the wrong place

## Acceptance Criteria

- [ ] **Given** a non-creator/non-admin user with no accessible content, **When** the browse page renders, **Then** the empty state reads: "Nothing here yet. Your team hasn't published anything yet." with a "Search for content" link to `/search`
- [ ] **Given** a creator or admin with no content, **When** the browse page renders, **Then** the existing empty state ("Upload your first piece" CTA) is unchanged
- [ ] **Given** a search with no results, **When** rendered, **Then** copy reads "No matches. Try different terms." (unchanged from current)

## Technical Notes

- In `BrowsePage.tsx`, the empty state currently checks `canCreate` for the CTA
- Add a second branch: `!isSearching && !canCreate` → show the "Your team hasn't published anything yet" variant with a `<Link to="/search">` CTA

## Dependencies

### Requires
- 012-browse-page-redesign (same page, deploy together)

### Enables
- N/A

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Creator with no content and search active | Shows "No matches" (search empty state, unchanged) |
| User transitions from VIEWER to CREATOR role | Page re-renders with creator empty state automatically |

## Out of Scope

- Onboarding wizard / guided tour
- "Request access" flow
