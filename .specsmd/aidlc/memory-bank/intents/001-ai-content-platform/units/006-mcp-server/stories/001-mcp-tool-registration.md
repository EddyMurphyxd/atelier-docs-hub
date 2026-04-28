---
id: 001-mcp-tool-registration
unit: 006-mcp-server
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 006-mcp-server
implemented: false
---

# Story: 001-mcp-tool-registration

## User Story

**As an** MCP client (Claude Desktop, CoPilot, ChatGPT Enterprise)
**I want** to discover all available platform tools
**So that** I can help users interact with the platform through natural conversation

## Acceptance Criteria

- [ ] **Given** an MCP client connects, **When** it lists tools, **Then** all 7 tools are returned with correct names, descriptions, and input schemas
- [ ] **Given** a tool is called with valid input, **When** executed, **Then** it delegates to the backend API and returns a structured result
- [ ] **Given** a tool is called with invalid input, **When** validated, **Then** a descriptive error is returned (not a crash)
- [ ] **Given** the MCP server starts, **When** initialized, **Then** all tools are registered before accepting connections

## Technical Notes

- Tools: `publish_content`, `search_content`, `get_content`, `list_content`, `get_comments`, `add_comment`, `update_metadata`
- Each tool has: name, description, inputSchema (JSON Schema), handler function
- Tool descriptions written for LLM consumption (clear, action-oriented)
- Use `@modelcontextprotocol/sdk` `Server` class with `setRequestHandler(ListToolsRequestSchema, ...)`

## Dependencies

### Requires
- None (foundational MCP setup)

### Enables
- 002-mcp-api-key-auth
- 003-mcp-http-transport
- 004-mcp-stdio-transport

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| Backend API unreachable | Tool returns error message (not MCP crash) |
| Unknown tool called | MCP SDK handles with "method not found" |

## Out of Scope

- MCP resources (future bolt)
- MCP prompts (future bolt)
