---
id: 003-upload-triggers-analysis
unit: 012-mcp-tools-v2
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 012-mcp-tools-v2
implemented: false
---

# Story: 003-upload-triggers-analysis

## User Story

**As an** MCP client user who uploaded content
**I want** the AI analysis to run automatically after my upload
**So that** the content gets enriched metadata the same way UI uploads do

## Acceptance Criteria

- [ ] **Given** `upload_content` completes successfully, **When** the backend processes the upload, **Then** a pg-boss analysis job is enqueued (same as UI upload path — no separate MCP-specific code)
- [ ] **Given** the analysis job is enqueued, **When** the MCP client calls `describe_content(id)` immediately after upload, **Then** the response shows `status: "pending"` (not `unavailable`)
- [ ] **Given** the analysis completes, **When** the MCP client calls `describe_content(id)`, **Then** it returns the full analysis result
- [ ] **Given** the analysis fails after 3 retries, **When** the MCP client calls `describe_content(id)`, **Then** it returns the `failed` status message

## Technical Notes

- No new code required in the MCP layer — this story verifies the integration path works end-to-end
- The `POST /api/v1/content` handler already calls `enqueueAnalysis()` after this bolt; MCP upload reuses the same route
- This is primarily an integration/acceptance test story

## Dependencies

### Requires
- 002-upload-content-tool (upload must succeed first)
- 011-ai-document-intelligence/001-enqueue-analysis-on-upload (backend enqueue must fire)

### Enables
- 004-mcp-tools-v2-error-messages

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| pg-boss down at time of MCP upload | Upload still succeeds; analysis status shows `unavailable`; logged |
| MCP upload file type unsupported by Bedrock | Job enqueued; worker sets `failed`; `describe_content` returns failed message |

## Out of Scope

- MCP-specific analysis triggers separate from the shared upload path
