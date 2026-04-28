---
id: 017-viewer-ux-ui
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
type: simple-construction-bolt
status: complete
stories:
  - 001-toast-component
  - 002-centered-page-wrapper
  - 003-content-detail-layout-reflow
  - 004-content-preview-fullsize-modal
  - 005-summary-section-rename
  - 006-reactions-hide-zero
  - 007-comment-composer-plain-language
  - 008-comment-author-email-display
  - 010-breadcrumb-navigation
created: 2026-04-24T12:00:00.000Z
started: 2026-04-26T13:00:00.000Z
completed: "2026-04-26T00:05:36Z"
current_stage: null
stages_completed:
  - name: plan
    completed: 2026-04-26T13:00:00.000Z
    artifact: implementation-plan.md
  - name: implement
    completed: 2026-04-26T13:30:00.000Z
    artifact: implementation-walkthrough.md
requires_bolts:
  - 016-comment-author-api
enables_bolts:
  - 018-viewer-ux-ui-sharing
requires_units:
  - 001-comment-author-api
blocks: false
complexity:
  avg_complexity: 1
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 1
---

# Bolt: 017-viewer-ux-ui

## Overview

Core frontend UX improvements: shared infrastructure (Toast, CenteredPage), content detail page layout reflow, full-size preview modal, Summary rename, reactions polish, comment composer plain language, author email display, and breadcrumb.

## Objective

Deliver all "content detail + core feedback" improvements so the page works for non-technical users immediately after this bolt.

## Stories Included

- **001-toast-component**: Shared Toast + useToast hook (Must)
- **002-centered-page-wrapper**: CenteredPage wrapper + apply to all non-browse pages (Must)
- **003-content-detail-layout-reflow**: Two-row layout — preview+sidebar top, feedback full-width bottom (Must)
- **004-content-preview-fullsize-modal**: max-height scroll + "View full size" modal (Must)
- **005-summary-section-rename**: Rename AI Brief Analysis → Summary + disclaimer (Must)
- **006-reactions-hide-zero**: Hide reaction count when 0 (Must)
- **007-comment-composer-plain-language**: Remove markdown jargon; char counter threshold (Must)
- **008-comment-author-email-display**: Show authorEmail in CommentItem (Must)
- **010-breadcrumb-navigation**: "← All content" link (Must)

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Audit all affected files; confirm Modal.tsx is extensible; verify `authorEmail` is available from bolt 016
- [ ] **2. Implement**: Build Toast + CenteredPage first (shared deps); then layout reflow; then all component-level changes
- [ ] **3. Test & Verify**: Visual review on detail page; check breadcrumb, reactions, composer; confirm centered pages; run existing component tests

## Dependencies

### Requires
- 016-comment-author-api (authorEmail available on comment response)

### Enables
- 018-viewer-ux-ui-sharing (sharing + browse polish can proceed independently after this)

## Success Criteria

- [ ] Content detail page has two-row layout with full-width feedback section
- [ ] "← All content" breadcrumb present
- [ ] "View full size" button opens modal
- [ ] "Summary" heading with disclaimer visible
- [ ] Zero counts hidden on reactions
- [ ] Comment placeholder has no "markdown" word
- [ ] Comment author shows email address
- [ ] Login/Upload/Search/Connect/Admin pages are centered at max-w-4xl
- [ ] Toast renders correctly on trigger

## Notes

Build order within bolt: Toast → CenteredPage → Layout reflow → Preview modal → Summary rename → Reactions → Composer → Author email → Breadcrumb. This dependency order avoids re-work.
