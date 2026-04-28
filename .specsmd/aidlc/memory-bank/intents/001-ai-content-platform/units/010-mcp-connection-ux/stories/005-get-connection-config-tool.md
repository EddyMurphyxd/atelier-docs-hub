---
id: 005-get-connection-config-tool
unit: 010-mcp-connection-ux
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-23T00:00:00Z
assigned_bolt: 010-mcp-connection-ux
implemented: false
---

# Story: 005-get-connection-config-tool

## User Story

**As a** Claude Desktop user already connected via MCP
**I want** to ask Claude "how do I configure this MCP server on another machine?"
**So that** Claude can give me the exact config without me having to visit the web UI

## Acceptance Criteria

- [ ] **Given** the MCP server is running, **When** a client calls `get_connection_config`, **Then** the tool returns a JSON string with both HTTP and stdio config examples with the server URL pre-filled
- [ ] **Given** the tool is called with no arguments, **When** it executes, **Then** it returns successfully (the tool requires no input parameters)
- [ ] **Given** the authenticated user's API key is known from the request context, **When** the tool returns, **Then** the config snippet includes a placeholder `<YOUR_API_KEY>` (never echoes the actual key back for security)
- [ ] **Given** `MCP_SERVER_URL` env var is set on the MCP server, **When** the tool returns, **Then** the URL in the snippet matches `MCP_SERVER_URL`

## Technical Notes

- Add `get_connection_config` to existing `006-mcp-server` tool registry (same file, new `server.tool(...)` call)
- Returns `CallToolResult` with `content: [{ type: 'text', text: JSON.stringify(configObject, null, 2) }]`
- `MCP_SERVER_URL` read from `process.env.MCP_SERVER_URL` at runtime
- Intentionally does NOT echo the active API key (security: avoid key leakage in logs/responses)
- Config returned:
  ```json
  {
    "mcpServers": {
      "ai-content-platform": {
        "type": "http",
        "url": "https://<MCP_SERVER_URL>/mcp",
        "headers": { "x-api-key": "<YOUR_API_KEY>" }
      }
    }
  }
  ```

## Dependencies

### Requires
- 006-mcp-server (bolt 006, already complete — this story extends it)

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| `MCP_SERVER_URL` not set | Return snippet with `<MCP_SERVER_URL>` placeholder and a note to set the env var |
| Tool called by unauthenticated client | Blocked by existing API key auth middleware; returns 401 before tool executes |

## Out of Scope

- Returning a user-specific pre-filled key in the snippet (security risk)
- Config format for ChatGPT Enterprise / CoPilot (future bolt)
