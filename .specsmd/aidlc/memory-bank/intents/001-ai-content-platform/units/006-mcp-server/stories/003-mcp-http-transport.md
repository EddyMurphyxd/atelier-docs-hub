---
id: 003-mcp-http-transport
unit: 006-mcp-server
intent: 001-ai-content-platform
status: draft
priority: must
created: 2026-04-20T00:00:00Z
assigned_bolt: 006-mcp-server
implemented: false
---

# Story: 003-mcp-http-transport

## User Story

**As a** CoPilot or ChatGPT Enterprise user
**I want** to connect to the MCP server over HTTP
**So that** I can use platform tools from cloud-hosted AI assistants

## Acceptance Criteria

- [ ] **Given** `MCP_TRANSPORT=http`, **When** the server starts, **Then** it listens on the configured HTTP port
- [ ] **Given** an MCP client sends a POST request to `/mcp`, **When** processed, **Then** the tool response is returned as MCP-compliant JSON
- [ ] **Given** the server runs on Fargate (prod), **When** receiving requests, **Then** there are no cold starts and latency is predictable
- [ ] **Given** the server runs as Lambda (dev), **When** invoked, **Then** it handles the MCP HTTP request correctly

## Technical Notes

- Transport: `StreamableHTTPServerTransport` from `@modelcontextprotocol/sdk`
- Port configurable via `MCP_PORT` env var (default 3001)
- Fargate task definition in Terraform (prod); Lambda handler in Terraform (dev)
- Health check endpoint: `GET /health` → 200

## Dependencies

### Requires
- 001-mcp-tool-registration
- 002-mcp-api-key-auth

### Enables
- None (terminal — consumed by external MCP hosts)

## Edge Cases

| Scenario | Expected Behavior |
|----------|-------------------|
| MCP client sends malformed JSON | 400 returned by SDK |
| Backend API timeout | Tool returns timeout error, MCP connection remains open |

## Out of Scope

- WebSocket transport
- mTLS between MCP client and server (future bolt)
