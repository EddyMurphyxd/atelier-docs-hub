---
id: 018-viewer-ux-ui-sharing
unit: 002-viewer-ux-ui
intent: 003-non-technical-viewer-ux
type: simple-construction-bolt
status: complete
stories:
  - 009-sharing-panel-ux
created: 2026-04-24T12:00:00.000Z
started: 2026-04-26T14:10:00.000Z
completed: "2026-04-26T00:12:33Z"
current_stage: null
stages_completed:
  - name: plan
    completed: 2026-04-26T14:10:00.000Z
    artifact: implementation-plan.md
  - name: implement
    completed: 2026-04-26T14:30:00.000Z
    artifact: implementation-walkthrough.md
requires_bolts:
  - 017-viewer-ux-ui
enables_bolts: []
requires_units: []
blocks: false
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 018-viewer-ux-ui-sharing

## Overview

Sharing panel UX overhaul: rename Share button, add viewer copy-link affordance, email-only grant input, explicit copy button + toast, inline revoke confirmation.

## Objective

Fix sharing discoverability for all users — the last Must-only piece of the non-technical viewer UX intent.

## Stories Included

- **009-sharing-panel-ux**: Share button rename; viewer Copy link; email input; link copy toast; revoke confirm (Must)

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Confirm teams API endpoint for TEAM grant select; verify Toast from bolt 017 is available
- [ ] **2. Implement**: Sharing panel changes — Share button rename, viewer Copy link button, email input label, team name select, link copy + toast, revoke inline confirm
- [ ] **3. Test & Verify**: Test share flow as viewer (copy link toast); test grant by email; test revoke confirm flow

## Dependencies

### Requires
- 017-viewer-ux-ui (Toast component must exist)

### Enables
- None (final bolt for this intent)

## Success Criteria

- [ ] Owner/admin see "Share" button; clicking opens panel
- [ ] Viewer sees "Copy link" button; clicking copies URL + shows toast "Link copied"
- [ ] Grant access input shows "Email address" placeholder for USER type
- [ ] TEAM grant input is a select/typeahead, not raw ID input
- [ ] Generated link has explicit "Copy" button; toast appears on click
- [ ] Revoke shows inline confirm before executing

## Notes

Scoped to Must-only. Should stories (011-content-card-icons, 012-browse-page-redesign, 013-browse-empty-state) deferred to backlog.
