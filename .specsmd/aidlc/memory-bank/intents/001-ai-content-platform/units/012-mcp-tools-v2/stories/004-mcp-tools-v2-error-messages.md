---
id: 004-mcp-tools-v2-error-messages
unit: 012-mcp-tools-v2
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-24T09:00:00Z
assigned_bolt: 012-mcp-tools-v2
implemented: false
---

# Story: 004-mcp-tools-v2-error-messages

## User Story

**As an** LLM using these MCP tools
**I want** all error responses to be human-readable prose
**So that** I can relay meaningful information to the end user rather than raw error objects

## Acceptance Criteria

- [ ] **Given** any error in `describe_content` or `upload_content`, **When** the tool handler catches it, **Then** it returns a text response (not `isError: true` with a stack trace) describing what went wrong in plain English
- [ ] **Given** a 401/403 from the backend, **When** caught by either tool, **Then** the message is "Authentication failed. Check your API key." or "You do not have access to this content."
- [ ] **Given** a network timeout to the backend, **When** caught, **Then** the message is "The platform is temporarily unavailable. Please try again shortly."
- [ ] **Given** a validation error (missing required field), **When** the tool schema rejects the call before execution, **Then** the MCP SDK returns a schema validation error (standard behaviour — no custom handling needed)

## Technical Notes

- Shared `mcpErrorResponse(message: string)` helper wrapping `{ content: [{ type: 'text', text: message }] }`
- All tool handlers wrapped in try/catch that calls this helper
- HTTP status codes from backend mapped to user-friendly strings in a small lookup table

## Dependencies

### Requires
- 001-describe-content-tool
- 002-upload-content-tool

### Enables
- None (terminal story)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Unknown HTTP status from backend | "An unexpected error occurred. Please try again." |
| Backend returns HTML error page (e.g. 502) | Parse failure caught; generic error returned |

## Out of Scope

- Structured error codes for programmatic MCP client consumption (plain text is sufficient)
