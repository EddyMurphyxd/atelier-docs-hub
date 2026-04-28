---
id: 001-describe-content-tool
unit: 012-mcp-tools-v2
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 012-mcp-tools-v2
implemented: false
---

# Story: 001-describe-content-tool

## User Story

**As an** MCP client (Claude Desktop, CoPilot, ChatGPT Enterprise)
**I want** to call `describe_content(id)` and receive the AI-generated analysis
**So that** I can summarise or reason about a content item without retrieving the full file

## Acceptance Criteria

- [ ] **Given** the MCP server is running, **When** `describe_content` is called with a valid content ID, **Then** it is listed in the tool registry with a correct JSON Schema
- [ ] **Given** a valid content ID and `analysisStatus = complete`, **When** `describe_content(id)` is called, **Then** it returns a human-readable text block with description, tags, and suggested title
- [ ] **Given** `analysisStatus = pending` or `processing`, **When** the tool is called, **Then** it returns "Analysis is still in progress for this content item. Try again in a few seconds."
- [ ] **Given** `analysisStatus = failed` or `unavailable`, **When** the tool is called, **Then** it returns "AI analysis is not available for this content item."
- [ ] **Given** an invalid or inaccessible content ID, **When** the tool is called, **Then** it returns a clear error message (not a stack trace)

## Technical Notes

- Tool name: `describe_content`
- Input schema: `{ id: { type: "string", description: "Content item ID" } }`
- Delegates to `GET /api/v1/content/:id/analysis` via the internal HTTP client (same pattern as other tools)
- Response format (text, not JSON object): structured prose readable by the LLM

## Dependencies

### Requires
- 011-ai-document-intelligence/003-analysis-status-api (backend endpoint must exist)
- 006-mcp-server (tool registration infrastructure)

### Enables
- 004-mcp-tools-v2-error-messages (error handling applies to all tools)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Network error to backend | Return "Unable to retrieve analysis at this time." |
| Backend returns 403 | Return "You do not have access to this content item." |

## Out of Scope

- Returning the raw file content (use `get_content` tool for that)
