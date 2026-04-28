---
id: 012-mcp-tools-v2
unit: 012-mcp-tools-v2
intent: 001-ai-content-platform
type: simple-construction-bolt
status: complete
stories:
  - 001-describe-content-tool
  - 002-upload-content-tool
  - 003-upload-triggers-analysis
  - 004-mcp-tools-v2-error-messages
created: 2026-04-24T09:00:00Z
started: 2026-04-24T11:30:00Z
completed: 2026-04-24T12:00:00Z
current_stage: complete
stages_completed: [plan, implement, test]

requires_bolts:
  - 006-mcp-server
  - 011-ai-document-intelligence
enables_bolts: []
requires_units:
  - 006-mcp-server
  - 011-ai-document-intelligence
  - 002-content-service
blocks: false

complexity:
  avg_complexity: 2
  avg_uncertainty: 1
  max_dependencies: 3
  testing_scope: 2
---

# Bolt: 012-mcp-tools-v2

## Overview

Extends the existing MCP server with two new tools: `describe_content` retrieves the AI-generated analysis for any content item; `upload_content` allows MCP clients to upload a base64-encoded file and triggers the same async AI scan pipeline used by the UI. All errors return human-readable prose suitable for LLM consumption.

## Objective

Add `describe_content` and `upload_content` to `apps/mcp-server/`, fully wired to the backend API. Both tools work over HTTP transport (prod) and stdio transport (Claude Desktop).

## Stories Included

- **001-describe-content-tool**: MCP tool `describe_content` registered and callable (Must)
- **002-upload-content-tool**: MCP tool `upload_content` registered and callable (Must)
- **003-upload-triggers-analysis**: upload_content triggers AI analysis via pg-boss (Must)
- **004-mcp-tools-v2-error-messages**: Human-readable error messages for both tools (Must)

## Bolt Type

**Type**: simple-construction-bolt
**Definition**: `.specsmd/aidlc/templates/construction/bolt-types/simple-construction-bolt.md`

## Stages

- [ ] **1. Plan**: Implementation plan → `implementation-plan.md`
- [ ] **2. Implement**: Code → `apps/mcp-server/src/tools/describe-content.ts` + `apps/mcp-server/src/tools/upload-content.ts`
- [ ] **3. Test & Verify**: Test report → `test-walkthrough.md`

## Dependencies

### Requires
- **006-mcp-server** (Required): Base MCP server scaffold, transport, API key auth — Completed ✅
- **011-ai-document-intelligence** (Required): Analysis API endpoint must exist for `describe_content`

### Enables
- None (terminal bolt)

### Cross-Unit Dependencies
- **002-content-service**: Upload endpoint (`POST /api/v1/content`) — Completed ✅
- **011-ai-document-intelligence**: Analysis endpoint (`GET /api/v1/content/:id/analysis`) — Bolt 011

## Success Criteria

- [ ] `describe_content` callable from Claude Desktop via stdio; returns analysis result
- [ ] `upload_content` callable from Claude Desktop; creates content + enqueues scan
- [ ] Files > ~1MB return informative size-limit message (not a crash)
- [ ] All errors return LLM-readable prose, not stack traces
- [ ] Both tools listed correctly in MCP tool registry with valid JSON Schema

## Notes

- `upload_content` base64 decode: `Buffer.from(content, 'base64')` → Blob → FormData → POST
- Size guard: reject if `content.length > 1_400_000` before decoding
- Shared `mcpErrorResponse(msg)` helper for consistent error wrapping
