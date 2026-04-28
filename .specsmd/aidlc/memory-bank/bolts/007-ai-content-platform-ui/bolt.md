---
id: 007-ai-content-platform-ui
unit: 007-ai-content-platform-ui
intent: 001-ai-content-platform
type: simple-construction-bolt
status: complete
stories:
  - 001-login-page
  - 002-browse-page
  - 003-content-detail-page
  - 004-upload-page
  - 005-sharing-management
  - 006-admin-team-management
  - 007-admin-user-management
  - 008-role-based-ui
created: 2026-04-20T00:00:00.000Z
started: 2026-04-22T00:00:00.000Z
completed: "2026-04-21T23:26:45Z"
current_stage: null
stages_completed:
  - name: plan
    completed: 2026-04-22T00:30:00.000Z
    artifact: implementation-plan.md
  - name: implement
    completed: 2026-04-22T02:30:00.000Z
    artifact: implementation-walkthrough.md
  - name: test
    completed: 2026-04-22T02:35:00.000Z
    artifact: test-walkthrough.md
requires_bolts:
  - 001-auth-service
  - 002-content-service
  - 003-access-service
enables_bolts: []
requires_units: []
blocks: false
complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 3
---

# Bolt: 007-ai-content-platform-ui

## Overview

Implement the Vite + React SPA: login, browse, content detail, upload, sharing management, and admin pages (teams + users). Professional, polished UI for non-technical users.

## Objective

Deliver all user-facing pages with role-based UI, connected to the backend API, with a professional appearance suitable for executives and non-technical users.

## Stories Included

- **001-login-page**: User logs in and is redirected correctly (Must)
- **002-browse-page**: User browses accessible content (Must)
- **003-content-detail-page**: User views content detail with preview and interactions (Must)
- **004-upload-page**: Creator uploads and publishes content (Must)
- **005-sharing-management**: Creator manages access grants and shareable links (Must)
- **006-admin-team-management**: Admin manages teams and members (Must)
- **007-admin-user-management**: Admin manages users and roles (Must)
- **008-role-based-ui**: UI shows/hides actions based on user role (Must)

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Pending → implementation-plan.md
- [ ] **2. Implement**: Pending → src/apps/frontend/src/
- [ ] **3. Test**: Pending → test-report.md

## Dependencies

### Requires
- All backend units complete (all API endpoints must exist)

### Enables
- None (terminal unit — end-user facing)

## Success Criteria

- [ ] All 7 pages functional and connected to API
- [ ] Role-based routing enforced
- [ ] Shareable link redirect works end-to-end
- [ ] Professional visual appearance
- [ ] Tests passing (> 50% coverage)

## Notes

- Testing scope 3 (E2E + agentic verification) — Playwright E2E + LLM-as-judge for UX quality
- UX Guide to be defined post-Inception; use Tailwind CSS as default pending guide
