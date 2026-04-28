---
id: 004-content-preview-fullsize-modal
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 004-content-preview-fullsize-modal

## User Story

**As a** viewer reading a document
**I want** the preview to have a scrollable fixed height, with an option to open it full size
**So that** the page layout doesn't break on long documents and I can still read everything

## Acceptance Criteria

- [ ] **Given** the content preview pane, **When** content exceeds the pane height, **Then** the pane scrolls internally (no page-level overflow)
- [ ] **Given** any content type, **When** the preview pane renders, **Then** a "View full size" button is visible at the top-right corner of the pane
- [ ] **Given** the "View full size" button, **When** clicked, **Then** a centered modal opens at near-full viewport size (max-w-screen-xl, max-h-[90vh]) containing the same content preview
- [ ] **Given** the full-size modal, **When** Escape is pressed or the × button is clicked, **Then** the modal closes
- [ ] **Given** a PDF document, **When** opened full size, **Then** the iframe inside the modal fills the modal height

## Technical Notes

- `ContentPreview.tsx` gets `max-h-[60vh] overflow-auto` (or `overflow-hidden` for iframes with internal scroll)
- New `FullSizePreviewModal.tsx` wraps `<Modal>` with `max-w-screen-xl` override: `<Modal>` currently uses `max-w-lg` — pass a `size` prop or use a className override
- "View full size" button: absolute-positioned top-right overlay on the preview pane, icon button with tooltip "View full size"
- Reuse existing `Modal.tsx` — it already handles Escape key and backdrop click

## Dependencies

### Requires
- 003-content-detail-layout-reflow

### Enables
- N/A

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| IMAGE kind | Image fills modal width, maintains aspect ratio |
| CODE kind | Monospace pre block scrolls inside modal |
| Modal opened on mobile | Full-screen overlay on small viewports |

## Out of Scope

- Download button inside modal
- Zoom controls
