---
id: 002-reaction-counts
unit: 004-interaction-service
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 004-interaction-service
implemented: false
---

# Story: 002-reaction-counts

## User Story

**As a** user browsing content
**I want** to see aggregate reaction counts on content cards and detail pages
**So that** I can gauge team sentiment at a glance

## Acceptance Criteria

- [ ] **Given** a content item has reactions, **When** I view the browse list, **Then** each card shows the count for each reaction type (😍 N / 👍 N / ❓ N)
- [ ] **Given** a content item has no reactions, **When** shown on card, **Then** all counts display as 0
- [ ] **Given** my own reaction, **When** displayed, **Then** my active reaction is visually highlighted
- [ ] **Given** a new reaction is submitted, **When** the UI updates, **Then** counts reflect the change without full page reload

## Technical Notes

- Aggregate counts returned as part of content list and detail API responses
- Query: `SELECT type, COUNT(*) FROM reactions WHERE contentId = $id GROUP BY type`
- Include user's own reaction in response for UI highlight
- Optimistic UI update on the frontend (update count before server confirms)

## Dependencies

### Requires
- 001-react-to-content

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Content with 1000+ reactions | Counts shown accurately, no performance issue |

## Out of Scope

- Who reacted (only counts shown, not names)
