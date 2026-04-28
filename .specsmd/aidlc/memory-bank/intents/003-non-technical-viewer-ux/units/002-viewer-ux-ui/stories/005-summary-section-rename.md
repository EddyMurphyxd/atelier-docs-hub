---
id: 005-summary-section-rename
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
status: complete
priority: must
created: 2026-04-24T12:00:00.000Z
assigned_bolt: 017-viewer-ux-ui
implemented: true
---

# Story: 005-summary-section-rename

## User Story

**As a** non-technical viewer reading content
**I want** the AI-generated summary to be labelled plainly without AI jargon
**So that** I understand it's a summary and know to treat it as a starting point, not a fact

## Acceptance Criteria

- [ ] **Given** `BriefAnalysisSection`, **When** rendered, **Then** section heading reads "Summary" (not "AI Brief Analysis", "AI Summary", or any AI-prefixed label)
- [ ] **Given** the Summary section heading, **When** rendered, **Then** a single-line disclaimer appears directly below: "Generated automatically — may contain mistakes."
- [ ] **Given** the disclaimer text, **When** inspected, **Then** it uses `text-ink-muted text-xs` styling (subtle, not alarming)
- [ ] **Given** no analysis is available yet, **When** the section renders, **Then** the loading/empty state copy does not mention "AI" or "Brief"

## Technical Notes

- Modify `apps/frontend/src/features/analysis/components/BriefAnalysisSection.tsx`
- Change heading from "AI Brief Analysis" (or current value) to "Summary"
- Add `<p className="text-xs text-ink-muted mt-1">Generated automatically — may contain mistakes.</p>` below heading

## Dependencies

### Requires
- 003-content-detail-layout-reflow (section moves to sidebar)

### Enables
- N/A

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Analysis not yet generated | Placeholder text must not say "AI" |

## Out of Scope

- Re-triggering analysis generation
- Editing or dismissing the summary
