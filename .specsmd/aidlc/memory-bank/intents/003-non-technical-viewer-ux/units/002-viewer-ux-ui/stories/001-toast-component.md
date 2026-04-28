---
id: 001-toast-component
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 001-toast-component

## User Story

**As a** user performing an action (copying a link, granting access)
**I want** to see a brief confirmation notification
**So that** I know my action succeeded without having to look for a status label

## Acceptance Criteria

- [ ] **Given** a toast is triggered with a message, **When** it appears, **Then** it is visible in the bottom-right corner of the viewport for ~2 seconds then fades out
- [ ] **Given** the toast is visible, **When** a screen reader is active, **Then** the message is announced via `role="status"` ARIA live region
- [ ] **Given** multiple toasts are triggered rapidly, **When** they appear, **Then** they stack or replace each other without layout break
- [ ] **Given** a `useToast()` hook exists, **When** called with `showToast("message")`, **Then** a toast renders at the root level

## Technical Notes

- New file: `apps/frontend/src/shared/components/Toast.tsx` + `useToast` hook
- Mount a single `<ToastContainer>` in `App.tsx` (or root layout)
- No external library — use Tailwind transition classes for fade animation
- `role="status"` + `aria-live="polite"` for accessibility

## Dependencies

### Requires
- None (foundational component)

### Enables
- 009-sharing-panel-ux (copy link toast)
- 004-content-preview-fullsize-modal (optional close confirmation)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Toast triggered during page navigation | Dismissed without error |
| Very long message string | Truncates with ellipsis at 1 line |

## Out of Scope

- Error toasts (red variant) — plain success only for this intent
- Persistent toasts / dismiss button
