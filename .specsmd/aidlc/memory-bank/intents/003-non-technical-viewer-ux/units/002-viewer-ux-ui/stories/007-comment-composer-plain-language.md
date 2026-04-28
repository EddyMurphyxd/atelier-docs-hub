---
id: 007-comment-composer-plain-language
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 007-comment-composer-plain-language

## User Story

**As a** non-technical user writing a comment
**I want** the comment box to feel inviting and familiar
**So that** I'm not confused by references to "markdown" or intimidated by a character counter from the first keystroke

## Acceptance Criteria

- [ ] **Given** the CommentComposer, **When** rendered with default props, **Then** placeholder text does not contain the word "markdown"
- [ ] **Given** the CommentComposer default placeholder, **When** shown, **Then** it reads something like "Share your thoughts…" (no formatting hint)
- [ ] **Given** the char counter, **When** body length is < 1500 characters (75% of 2000), **Then** the counter is not visible
- [ ] **Given** the char counter, **When** body length is ≥ 1500 characters, **Then** the counter appears showing `{n}/2000`
- [ ] **Given** the CommentThread's call to CommentComposer, **When** the `placeholder` prop is omitted or uses the default, **Then** it shows the plain-language version

## Technical Notes

- In `CommentComposer.tsx`: change default `placeholder` prop value to `"Share your thoughts…"`
- Char counter condition: `body.length >= 1500` instead of always-visible
- `CommentThread.tsx` passes `placeholder="Share your thoughts… Be the first to leave feedback."` — update or remove the explicit markdown mention

## Dependencies

### Requires
- None

### Enables
- N/A

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| User pastes 2000+ chars at once | Counter appears immediately at/above limit |
| Counter appears mid-typing | No layout shift — counter space is pre-reserved with invisible placeholder |

## Out of Scope

- Rich text formatting toolbar
- Removing the Write/Preview tabs
