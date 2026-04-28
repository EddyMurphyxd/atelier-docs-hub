---
id: 006-mcp-server
unit: 006-mcp-server
intent: 001-ai-content-platform
type: simple-construction-bolt
status: complete
stories:
  - 001-mcp-tool-registration
  - 002-mcp-api-key-auth
  - 003-mcp-http-transport
  - 004-mcp-stdio-transport
created: 2026-04-20T00:00:00Z
started: 2026-04-22T18:15:00Z
completed: 2026-04-22T21:40:00Z
current_stage: test
stages_completed:
  - name: plan
    completed: 2026-04-22T18:15:00Z
    artifact: implementation-plan.md
  - name: implement
    completed: 2026-04-22T19:45:00Z
    artifact: implementation-walkthrough.md
  - name: test
    completed: 2026-04-22T21:40:00Z
    artifact: test-walkthrough.md

requires_bolts: [001-auth-service, 002-content-service, 003-access-service, 005-search-service]
deferred_dependencies: [004-interaction-service]
enables_bolts: []
requires_units: []
blocks: false

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 006-mcp-server

## Overview

Implement the standalone MCP server: register all 7 tools, API key auth, HTTP transport (prod/Fargate), and stdio transport (dev/Claude Desktop).

## Objective

Deliver an independently runnable MCP server that enables LLMs to publish, search, and manage AI content through natural conversation.

## Stories Included

- **001-mcp-tool-registration**: All 7 MCP tools registered with correct schemas (Must)
- **002-mcp-api-key-auth**: API key validated and resolved to user identity (Must)
- **003-mcp-http-transport**: MCP server runs as HTTP service for prod (Must)
- **004-mcp-stdio-transport**: MCP server runs via stdio for Claude Desktop (Must)

## Bolt Type

**Type**: Simple Construction Bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [x] **1. Plan**: Complete → implementation-plan.md
- [x] **2. Implement**: Complete → implementation-walkthrough.md
- [x] **3. Test**: Complete → test-walkthrough.md

## Dependencies

### Requires
- All backend units complete (tools delegate to backend API)

### Enables
- None (terminal unit — consumed by external MCP hosts)

## Success Criteria

- [x] All 5 shipped tools callable from Claude Desktop via stdio (stories scoped to 5; get/list/search/publish/update_metadata)
- [x] All 5 shipped tools callable via HTTP transport
- [x] API key auth enforced (header `X-API-Key`; 401 on miss/invalid; backend JWT exchange cached + 401-retry)
- [x] Tests passing (240/240; overall 85.95 % stmts, well above the 50 % gate)
