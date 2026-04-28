---
id: 004-mcp-stdio-transport
unit: 006-mcp-server
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 006-mcp-server
implemented: false
---

# Story: 004-mcp-stdio-transport

## User Story

**As a** Claude Desktop user
**I want** to run the MCP server locally via stdio
**So that** I can use platform tools directly from Claude Desktop without a cloud deployment

## Acceptance Criteria

- [ ] **Given** `MCP_TRANSPORT=stdio`, **When** the server starts, **Then** it communicates via stdin/stdout (MCP stdio protocol)
- [ ] **Given** Claude Desktop is configured with the MCP server command, **When** it starts a conversation, **Then** all 7 tools are available
- [ ] **Given** the stdio server is running, **When** a tool is called, **Then** it connects to the configured backend API URL and returns results
- [ ] **Given** the server is started without `MCP_TRANSPORT`, **When** environment is development, **Then** stdio is the default

## Technical Notes

- Transport: `StdioServerTransport` from `@modelcontextprotocol/sdk`
- Claude Desktop config (`claude_desktop_config.json`):
  ```json
  {
    "mcpServers": {
      "ai-content-platform": {
        "command": "npx",
        "args": ["-y", "@org/ai-content-platform-mcp"],
        "env": { "API_KEY": "...", "API_BASE_URL": "https://api.platform.example.com" }
      }
    }
  }
  ```
- Transport selected via `MCP_TRANSPORT=stdio|http` env var
- Same codebase, different transport — no logic duplication

## Dependencies

### Requires
- 001-mcp-tool-registration
- 002-mcp-api-key-auth
- 003-mcp-http-transport (shared tool handlers)

### Enables
- None

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Backend API unreachable from local machine | Clear error message with API_BASE_URL hint |
| stdio server receives SIGTERM | Graceful shutdown |

## Out of Scope

- Local DB access (always delegates to backend API)
- Packaging as standalone binary (npx-runnable npm package for v1)
