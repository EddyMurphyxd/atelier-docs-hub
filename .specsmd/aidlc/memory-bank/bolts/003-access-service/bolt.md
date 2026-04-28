---
id: 003-access-service
unit: 003-access-service
intent: 001-ai-content-platform
type: ddd-construction-bolt
status: complete
stories:
  - 001-manage-users
  - 002-manage-teams
  - 003-default-team-visibility
  - 004-explicit-grant
  - 005-shareable-link
  - 006-revoke-access
  - 007-access-check
created: 2026-04-20T00:00:00Z
started: 2026-04-21T15:25:00Z
completed: 2026-04-21T16:20:00Z
current_stage: complete
stages_completed:
  - name: model
    completed: 2026-04-21T15:30:00Z
    artifact: ddd-01-domain-model.md
  - name: design
    completed: 2026-04-21T15:45:00Z
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: 2026-04-21T15:50:00Z
    artifact: adr-001-single-query-access-check.md
  - name: implement
    completed: 2026-04-21T16:00:00Z
    artifact: implementation-walkthrough.md
  - name: test
    completed: 2026-04-21T16:15:00Z
    artifact: ddd-03-test-report.md

requires_bolts: [001-auth-service]
enables_bolts: [002-content-service, 005-search-service, 006-mcp-server, 007-ai-content-platform-ui]
requires_units: []
blocks: false

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 003-access-service

## Overview

Implement the access control domain: RBAC, team management, default team visibility, per-user/team grants, time-limited shareable links, revocation, and the reusable access check middleware.

## Objective

Deliver a complete, secure access control system that all other units consume. The `checkAccess` middleware is a critical shared dependency.

## Stories Included

- **001-manage-users**: Admin creates and deactivates users (Must)
- **002-manage-teams**: Admin creates teams and assigns members (Must)
- **003-default-team-visibility**: Content auto-shared with creator's teams on publish (Must)
- **004-explicit-grant**: Creator grants access to specific user or team (Must)
- **005-shareable-link**: Creator generates time-limited shareable link (Must)
- **006-revoke-access**: Creator or Admin revokes access immediately (Must)
- **007-access-check**: Reusable access check middleware (Must)

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- [x] **1. Domain Model**: Complete → ddd-01-domain-model.md
- [x] **2. Technical Design**: Complete → ddd-02-technical-design.md
- [x] **3. ADR Analysis**: Complete → adr-001-single-query-access-check.md
- [x] **4. Implement**: Complete → implementation-walkthrough.md
- [x] **5. Test**: Complete → ddd-03-test-report.md (138/138 tests, 84% stmt / 92% branch)

## Dependencies

### Requires
- 001-auth-service (JWT middleware, userId/role)

### Enables
- 002-content-service (publish triggers default team visibility)
- 005-search-service (access-filtered results)
- 006-mcp-server (access check for all tool calls)
- 007-ai-content-platform-ui (sharing, admin pages)

## Success Criteria

- [x] Unauthorized content access returns 403
- [x] Expired grants/links deny access automatically
- [x] Revocation takes effect immediately (revokedAt set synchronously)
- [x] Access check adds < 10ms to request latency (single SQL union, indexed columns — ADR-001)
- [x] Tests passing (> 50% coverage) — 138/138 tests, 84% stmt / 92% branch
