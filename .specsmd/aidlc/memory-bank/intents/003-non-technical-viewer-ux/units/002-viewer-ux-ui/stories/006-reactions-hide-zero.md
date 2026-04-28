---
id: 006-reactions-hide-zero
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 006-reactions-hide-zero

## User Story

**As a** viewer looking at a document's reactions
**I want** to see only reactions that have been given
**So that** the reactions bar doesn't look like a row of empty buttons with zeros

## Acceptance Criteria

- [ ] **Given** a reaction emoji with count = 0, **When** the ReactionsBar renders, **Then** the count span is not rendered (emoji only)
- [ ] **Given** a reaction emoji with count ≥ 1, **When** the ReactionsBar renders, **Then** the count span is visible showing the number
- [ ] **Given** the user adds a reaction (optimistic update sets count to 1), **When** the count span appears, **Then** it transitions in without layout jump

## Technical Notes

- In `ReactionsBar.tsx`, change `<span>{count}</span>` to `{count > 0 && <span>{count}</span>}`
- The button itself always renders (user can still click to add a reaction)
- Aria-label already includes the count: `${REACTION_EMOJI_LABEL[emoji]} (${count})` — keep this unchanged for screen readers

## Dependencies

### Requires
- None (isolated change)

### Enables
- N/A

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Count transitions 0 → 1 via optimistic update | Count span appears; no layout shift |
| All reactions are 0 | Bar renders with emoji-only buttons, no counts visible |

## Out of Scope

- Hiding the entire button when count is 0 (button must remain for interaction)
