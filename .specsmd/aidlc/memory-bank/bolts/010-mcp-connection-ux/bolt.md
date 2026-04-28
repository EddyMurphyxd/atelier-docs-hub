---
id: 010-mcp-connection-ux
unit: 010-mcp-connection-ux
intent: 001-ai-content-platform
type: simple-construction-bolt
status: completed
stories:
  - 001-generate-api-key
  - 002-revoke-api-key
  - 003-connect-page
  - 004-copy-config-snippet
  - 005-get-connection-config-tool
  - 006-api-key-backend
created: 2026-04-23T00:00:00Z
started: 2026-04-23T10:00:00Z
completed: 2026-04-23T15:05:00Z
current_stage: done
stages_completed:
  - name: plan
    completed: 2026-04-23T10:00:00Z
    artifact: implementation-plan.md
  - name: implement
    completed: 2026-04-23T14:45:00Z
    artifact: implementation-walkthrough.md
  - name: test
    completed: 2026-04-23T15:05:00Z
    artifact: test-walkthrough.md

requires_bolts:
  - 006-mcp-server
  - 007-ai-content-platform-ui
enables_bolts: []
requires_units:
  - 001-auth-service
  - 006-mcp-server
  - 007-ai-content-platform-ui
blocks: false

complexity:
  avg_complexity: 2
  avg_uncertainty: 2
  max_dependencies: 2
  testing_scope: 2
---

# Bolt: 010-mcp-connection-ux

## Overview

Closes the MCP onboarding gap: users have no way to connect Claude Desktop to the deployed MCP server because (a) there is no API key management UI and (b) they don't know what config to use. This bolt delivers both — plus a self-describing MCP tool so Claude itself can answer the question.

## Objective

1. Backend: `ApiKey` Prisma model + CRUD endpoints (`POST/GET/DELETE /api/v1/api-keys`)
2. Frontend: API Keys settings page (generate / revoke) + "Connect" page (setup guide + config snippet + copy button)
3. MCP server: new `get_connection_config` tool added to the existing server

## Stories Included

- **006-api-key-backend**: Prisma model, hashed key storage, CRUD endpoints (Must) — build first, enables all others
- **001-generate-api-key**: UI to generate named key; one-time plaintext display (Must)
- **002-revoke-api-key**: UI to revoke key with confirmation (Must)
- **003-connect-page**: Setup guide page with key selector and dynamic config snippet (Must)
- **004-copy-config-snippet**: One-click copy of JSON snippet with clipboard fallback (Must)
- **005-get-connection-config-tool**: MCP tool returning server connection config (Must)

## Bolt Type

**Type**: simple-construction-bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Implementation plan → `implementation-plan.md`
- [ ] **2. Implement**: Code across backend, frontend, and MCP server
- [ ] **3. Test & Verify**: Test report → `test-walkthrough.md`

## Dependencies

### Requires
- **006-mcp-server** (Required): Existing MCP server to extend with `get_connection_config` tool — Completed ✅
- **007-ai-content-platform-ui** (Required): Router + nav scaffold to add new Settings pages — Completed ✅
- **001-auth-service** (Required): JWT middleware for protecting API key endpoints — Completed ✅

### Enables
- None (terminal bolt)

## Success Criteria

- [ ] User can generate API key; plaintext shown exactly once
- [ ] User can revoke key; subsequent MCP calls with that key return 401
- [ ] Connect page renders working config snippet with selected key
- [ ] Copy button works; fallback selection on clipboard API unavailability
- [ ] `get_connection_config` MCP tool returns valid JSON config
- [ ] Tests passing, coverage > 50%

## Notes

- Implement stories in this order: `006-api-key-backend` → `001` → `002` → `006-api-key-backend` (MCP auth update) → `003` → `004` → `005`
- `avg_uncertainty: 2` because bcrypt timing on MCP auth path (10 keys × bcrypt.compare) needs measurement — if p95 > 500ms, switch to a faster hash or index differently
- `VITE_MCP_SERVER_URL` must be added to frontend env vars; verify it's set in the Terraform / CI pipeline
