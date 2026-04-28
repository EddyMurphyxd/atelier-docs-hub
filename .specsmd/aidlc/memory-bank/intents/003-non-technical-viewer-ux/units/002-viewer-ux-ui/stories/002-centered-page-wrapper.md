---
id: 002-centered-page-wrapper
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 002-centered-page-wrapper

## User Story

**As a** user on any non-browse page
**I want** the page content to be centered and not stretch to the full screen width
**So that** forms and admin pages feel comfortable to read and interact with

## Acceptance Criteria

- [ ] **Given** a new `<CenteredPage>` component exists, **When** rendered, **Then** it wraps children in a `max-w-4xl mx-auto px-6` container
- [ ] **Given** Login, Upload, Search, Connect pages, **When** viewed, **Then** their main content renders inside `<CenteredPage>`
- [ ] **Given** Admin (users + teams) pages, **When** viewed, **Then** their content renders inside `<CenteredPage>`
- [ ] **Given** Browse (`/browse`) and Content Detail (`/content/:id`), **When** viewed, **Then** they are **not** wrapped in `<CenteredPage>` (remain full-width)

## Technical Notes

- New file: `apps/frontend/src/shared/components/CenteredPage.tsx`
- Simple wrapper: `<div className="max-w-4xl mx-auto w-full px-6">{children}</div>`
- Apply in each affected page component directly (not in router/layout) to keep layout control explicit

## Dependencies

### Requires
- None

### Enables
- N/A (applies alongside other stories)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Mobile viewport narrower than max-w-4xl | Container fills full width naturally |
| Nested CenteredPage (accidental double-wrap) | max-w still correct — nested div has no additional effect |

## Out of Scope

- Responsive breakpoint variations
- Per-page max-width customization
