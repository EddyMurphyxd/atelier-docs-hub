---
id: 001-auth-service
unit: 001-auth-service
intent: 001-ai-content-platform
type: ddd-construction-bolt
status: complete
stories:
  - 001-user-login
  - 002-jwt-validation
  - 003-shareable-link-redirect
  - 004-sso-ready-config
created: 2026-04-20T00:00:00Z
started: 2026-04-21T01:25:00Z
completed: 2026-04-21T15:20:00Z
current_stage: complete
stages_completed:
  - name: model
    completed: 2026-04-21T01:30:00Z
    artifact: ddd-01-domain-model.md
  - name: design
    completed: 2026-04-21T01:45:00Z
    artifact: ddd-02-technical-design.md
  - name: adr
    completed: 2026-04-21T01:50:00Z
    artifact: null
    note: skipped — no ADRs created
  - name: implement
    completed: 2026-04-21T02:30:00Z
    artifact: implementation-walkthrough.md
  - name: test
    completed: 2026-04-21T15:20:00Z
    artifact: ddd-03-test-report.md

requires_bolts: []
enables_bolts: [002-content-service, 003-access-service, 004-interaction-service, 005-search-service, 006-mcp-server, 007-ai-content-platform-ui]
requires_units: []
blocks: false

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 1
  testing_scope: 2
---

# Bolt: 001-auth-service

## Overview

Implement the authentication domain: login, JWT issuance/validation middleware, shareable link redirect flow, and SSO-ready configuration.

## Objective

Deliver a working JWT auth system that all other units depend on. JWT validation middleware must be reusable across all Hono services.

## Stories Included

- **001-user-login**: User logs in with email and password (Must)
- **002-jwt-validation**: JWT validated on every protected request (Must)
- **003-shareable-link-redirect**: Unauthenticated user redirected to login then back (Must)
- **004-sso-ready-config**: Auth config via environment variables (Must)

## Bolt Type

**Type**: DDD Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/ddd-construction-bolt.md`

## Stages

- [x] **1. Domain Model**: Complete → ddd-01-domain-model.md
- [x] **2. Technical Design**: Complete → ddd-02-technical-design.md
- [x] **3. ADR Analysis** (Optional): Skipped — no ADR-worthy decisions selected
- [x] **4. Implement**: Complete → implementation-walkthrough.md (apps/backend/src/{domain,application,infrastructure,api}/auth/)
- [x] **5. Test**: Complete → ddd-03-test-report.md (98/98 tests, 86% stmt / 91% branch coverage)

## Dependencies

### Requires
- None (foundational bolt)

### Enables
- 002-content-service (needs JWT middleware)
- 003-access-service (needs JWT middleware)
- 004-interaction-service (needs JWT middleware)
- 005-search-service (needs JWT middleware)
- 006-mcp-server (needs API key auth, which resolves via auth domain)
- 007-ai-content-platform-ui (needs login API)

## Success Criteria

- [x] Login returns JWT on valid credentials
- [x] Invalid credentials return 401
- [x] JWT middleware reusable across all backend units
- [x] Shareable link redirect works end-to-end (sanitizeRedirect in @ai-content/auth-shared)
- [x] Tests passing (> 50% coverage) — 98/98 tests, 86% stmt / 91% branch
